import express from 'express';
import ProxyHost from '../models/ProxyHost.js';
import { authenticate } from '../middleware/auth.js';
import CaddyfileGenerator from '../services/caddyfile-generator.js';
import { systemctl } from '../utils/systemctl.js';
const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all proxy hosts
router.get('/', async (req, res) => {
	try {
		const hosts = await ProxyHost.query()
			.orderBy('created_at', 'desc');
		
		// Format each host to ensure JSON fields are parsed and booleans are converted
		const formatted = hosts.map(host => host.$formatJson(host));
		res.json({
			success: true,
			data: formatted,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Get single proxy host
router.get('/:id', async (req, res) => {
	try {
		const host = await ProxyHost.query()
			.findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Proxy host not found',
			});
		}
		
		// Format the host to ensure JSON fields are parsed and booleans are converted
		const formatted = host.$formatJson(host);
		res.json({
			success: true,
			data: formatted,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Create proxy host
router.post('/', async (req, res) => {
	try {
		const data = normalizeBooleanFields(req.body);
		
		// Validate required fields
		if (!data.domain_names || !data.forward_host || !data.forward_port) {
			return res.status(400).json({
				success: false,
				message: 'Missing required fields: domain_names, forward_host, forward_port',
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

		// Check for duplicate domains
		const existingHosts = await ProxyHost.query()
			.where('enabled', true);
		
		for (const existingHost of existingHosts) {
			const existingDomains = existingHost.getDomainNamesArray();
			const newDomains = Array.isArray(data.domain_names) ? data.domain_names : [data.domain_names];
			
			for (const newDomain of newDomains) {
				if (existingDomains.includes(newDomain)) {
					return res.status(400).json({
						success: false,
						message: `Domain ${newDomain} is already in use`,
					});
				}
			}
		}

		// Prepare data for insertion
		const insertData = {
			...data,
			domain_names: JSON.stringify(data.domain_names),
			basic_auth_user_ids: data.basic_auth_user_ids ? JSON.stringify(data.basic_auth_user_ids) : null,
			upstreams: data.upstreams ? JSON.stringify(data.upstreams) : null,
			custom_headers_up: data.custom_headers_up ? JSON.stringify(data.custom_headers_up) : null,
			custom_headers_down: data.custom_headers_down ? JSON.stringify(data.custom_headers_down) : null,
			tls_insecure_skip_verify: data.tls_insecure_skip_verify ?? false, // Default to false if not provided
		};

		// Create the host
		const host = await ProxyHost.query().insert(insertData);
		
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

// Update proxy host
router.put('/:id', async (req, res) => {
	try {
		const host = await ProxyHost.query().findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Proxy host not found',
			});
		}

		const data = normalizeBooleanFields(req.body);
		
		// Validate domain names if provided
		if (data.domain_names) {
			if (typeof data.domain_names === 'string') {
				try {
					data.domain_names = JSON.parse(data.domain_names);
				} catch (e) {
					data.domain_names = [data.domain_names];
				}
			}

			// Check for duplicate domains (excluding current host)
			const existingHosts = await ProxyHost.query()
				.where('enabled', true)
				.whereNot('id', req.params.id);
			
			for (const existingHost of existingHosts) {
				const existingDomains = existingHost.getDomainNamesArray();
				const newDomains = Array.isArray(data.domain_names) ? data.domain_names : [data.domain_names];
				
				for (const newDomain of newDomains) {
					if (existingDomains.includes(newDomain)) {
						return res.status(400).json({
							success: false,
							message: `Domain ${newDomain} is already in use`,
						});
					}
				}
			}
		}

		// Prepare data for update
		const updateData = { ...data };
		if (updateData.domain_names) {
			updateData.domain_names = JSON.stringify(updateData.domain_names);
		}
		if (updateData.basic_auth_user_ids !== undefined) {
			updateData.basic_auth_user_ids = updateData.basic_auth_user_ids 
				? JSON.stringify(updateData.basic_auth_user_ids) 
				: null;
		}
		if (updateData.upstreams) {
			updateData.upstreams = JSON.stringify(updateData.upstreams);
		}
		if (updateData.custom_headers_up) {
			updateData.custom_headers_up = JSON.stringify(updateData.custom_headers_up);
		}
		if (updateData.custom_headers_down) {
			updateData.custom_headers_down = JSON.stringify(updateData.custom_headers_down);
		}
		// Ensure tls_insecure_skip_verify defaults to false if not provided
		if (updateData.tls_insecure_skip_verify === undefined) {
			updateData.tls_insecure_skip_verify = false;
		}

		// Update the host
		const updated = await ProxyHost.query()
			.patchAndFetchById(req.params.id, updateData);
		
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

// Delete proxy host
router.delete('/:id', async (req, res) => {
	try {
		const deleted = await ProxyHost.query().deleteById(req.params.id);
		
		if (!deleted) {
			return res.status(404).json({
				success: false,
				message: 'Proxy host not found',
			});
		}
		
		// Regenerate Caddyfile
		await regenerateCaddyfile();
		
		res.json({
			success: true,
			message: 'Proxy host deleted',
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
		const host = await ProxyHost.query().findById(req.params.id);
		
		if (!host) {
			return res.status(404).json({
				success: false,
				message: 'Proxy host not found',
			});
		}

		const updated = await ProxyHost.query()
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
		const redirectionHosts = await (await import('../models/RedirectionHost.js')).default.query().where('enabled', true);
		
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
