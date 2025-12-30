import express from 'express';
import RedirectionHost from '../models/RedirectionHost.js';
import { authenticate } from '../middleware/auth.js';
import CaddyfileGenerator from '../services/caddyfile-generator.js';
import ProxyHost from '../models/ProxyHost.js';
import { systemctl } from '../utils/systemctl.js';
import signale from 'signale';
const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all redirection hosts
router.get('/', async (req, res) => {
	try {
		const hosts = await RedirectionHost.query()
			.orderBy('created_at', 'desc');
		
		res.json({
			success: true,
			data: hosts,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Get single redirection host
router.get('/:id', async (req, res) => {
	try {
		const host = await RedirectionHost.query().findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Redirection host not found',
			});
		}
		
		res.json({
			success: true,
			data: host,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Create redirection host
router.post('/', async (req, res) => {
	try {
		const data = req.body;
		
		// Validate required fields
		if (!data.domain_names || !data.redirect_to) {
			return res.status(400).json({
				success: false,
				message: 'Missing required fields: domain_names, redirect_to',
			});
		}

		// Ensure domain_names is an array
		if (typeof data.domain_names === 'string') {
			try {
				data.domain_names = JSON.parse(data.domain_names);
			} catch (e) {
				data.domain_names = [data.domain_names];
			}
		}

		// Check for duplicate domains (across both proxy and redirection hosts)
		const existingProxyHosts = await ProxyHost.query().where('enabled', true);
		const existingRedirHosts = await RedirectionHost.query().where('enabled', true);
		
		const allExistingDomains = new Set();
		existingProxyHosts.forEach(host => {
			host.getDomainNamesArray().forEach(domain => allExistingDomains.add(domain));
		});
		existingRedirHosts.forEach(host => {
			host.getDomainNamesArray().forEach(domain => allExistingDomains.add(domain));
		});
		
		const newDomains = Array.isArray(data.domain_names) ? data.domain_names : [data.domain_names];
		for (const newDomain of newDomains) {
			if (allExistingDomains.has(newDomain)) {
				return res.status(400).json({
					success: false,
					message: `Domain ${newDomain} is already in use`,
				});
			}
		}

		// Create the host
		const host = await RedirectionHost.query().insert(data);
		
		// Regenerate Caddyfile
		await regenerateCaddyfile();
		
		res.status(201).json({
			success: true,
			data: host,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Update redirection host
router.put('/:id', async (req, res) => {
	try {
		const host = await RedirectionHost.query().findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Redirection host not found',
			});
		}

		const data = req.body;
		
		// Validate domain names if provided
		if (data.domain_names) {
			if (typeof data.domain_names === 'string') {
				try {
					data.domain_names = JSON.parse(data.domain_names);
				} catch (e) {
					data.domain_names = [data.domain_names];
				}
			}

			// Check for duplicate domains
			const existingProxyHosts = await ProxyHost.query().where('enabled', true);
			const existingRedirHosts = await RedirectionHost.query()
				.where('enabled', true)
				.whereNot('id', req.params.id);
			
			const allExistingDomains = new Set();
			existingProxyHosts.forEach(h => {
				h.getDomainNamesArray().forEach(domain => allExistingDomains.add(domain));
			});
			existingRedirHosts.forEach(h => {
				h.getDomainNamesArray().forEach(domain => allExistingDomains.add(domain));
			});
			
			const newDomains = Array.isArray(data.domain_names) ? data.domain_names : [data.domain_names];
			for (const newDomain of newDomains) {
				if (allExistingDomains.has(newDomain)) {
					return res.status(400).json({
						success: false,
						message: `Domain ${newDomain} is already in use`,
					});
				}
			}
		}

		// Update the host
		const updated = await RedirectionHost.query()
			.patchAndFetchById(req.params.id, data);
		
		// Regenerate Caddyfile
		await regenerateCaddyfile();
		
		res.json({
			success: true,
			data: updated,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Delete redirection host
router.delete('/:id', async (req, res) => {
	try {
		const deleted = await RedirectionHost.query().deleteById(req.params.id);
		
		if (!deleted) {
			return res.status(404).json({
				success: false,
				message: 'Redirection host not found',
			});
		}
		
		// Regenerate Caddyfile
		await regenerateCaddyfile();
		
		res.json({
			success: true,
			message: 'Redirection host deleted',
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Toggle enable/disable
router.patch('/:id/toggle', async (req, res) => {
	try {
		const host = await RedirectionHost.query().findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Redirection host not found',
			});
		}

		const updated = await RedirectionHost.query()
			.patchAndFetchById(req.params.id, { enabled: !host.enabled });
		
		// Regenerate Caddyfile
		await regenerateCaddyfile();
		
		res.json({
			success: true,
			data: updated,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Helper function to regenerate Caddyfile
async function regenerateCaddyfile() {
	try {
		const proxyHosts = await ProxyHost.query().where('enabled', true);
		const redirectionHosts = await RedirectionHost.query().where('enabled', true);
		
		const generator = new CaddyfileGenerator(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
		const result = await generator.generateAndWrite(proxyHosts, redirectionHosts);
		
		if (result.valid) {
			// Reload Caddy
			try {
				await systemctl('reload', 'caddy');
			} catch (reloadErr) {
				signale.warn('Failed to reload Caddy:', reloadErr.message);
			}
		}
		
		return result;
	} catch (err) {
		console.error('Failed to regenerate Caddyfile:', err);
		throw err;
	}
}

export default router;
