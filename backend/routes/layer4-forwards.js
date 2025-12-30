import express from 'express';
import Layer4Forward from '../models/Layer4Forward.js';
import { authenticate } from '../middleware/auth.js';
import CaddyfileGenerator from '../services/caddyfile-generator.js';
import ProxyHost from '../models/ProxyHost.js';
import RedirectionHost from '../models/RedirectionHost.js';
import signale from 'signale';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all Layer 4 forwards
router.get('/', async (req, res) => {
	try {
		const forwards = await Layer4Forward.query().orderBy('listen_port', 'asc');
		res.json({ success: true, data: forwards });
	} catch (error) {
		signale.error('Error fetching Layer 4 forwards:', error);
		res.status(500).json({ success: false, message: 'Error fetching Layer 4 forwards', error: error.message });
	}
});

// Get a single Layer 4 forward by ID
router.get('/:id', authenticate, async (req, res) => {
	try {
		const forward = await Layer4Forward.query().findById(req.params.id);
		if (!forward) {
			return res.status(404).json({ success: false, message: 'Layer 4 forward not found' });
		}
		res.json({ success: true, data: forward });
	} catch (error) {
		signale.error('Error fetching Layer 4 forward:', error);
		res.status(500).json({ success: false, message: 'Error fetching Layer 4 forward', error: error.message });
	}
});

// Create a new Layer 4 forward
router.post('/', authenticate, async (req, res) => {
	try {
		const { listen_port, upstream_host, upstream_port, protocol, name, description, enabled } = req.body;

		// Check if port is already in use
		const existing = await Layer4Forward.query()
			.where('listen_port', listen_port)
			.first();

		if (existing) {
			return res.status(400).json({ success: false, message: `Port ${listen_port} is already in use` });
		}

		const newForward = await Layer4Forward.query().insert({
			listen_port,
			upstream_host,
			upstream_port,
			protocol: protocol || 'tcp',
			name,
			description,
			enabled: enabled !== undefined ? enabled : true,
		});

		await regenerateCaddyfile();

		res.status(201).json({ success: true, message: 'Layer 4 forward created successfully', data: newForward });
	} catch (error) {
		signale.error('Error creating Layer 4 forward:', error);
		res.status(400).json({ success: false, message: error.message });
	}
});

// Update an existing Layer 4 forward
router.put('/:id', authenticate, async (req, res) => {
	try {
		const { listen_port, upstream_host, upstream_port, protocol, name, description, enabled } = req.body;

		// Check if port is already in use by another forward
		if (listen_port) {
			const existing = await Layer4Forward.query()
				.where('listen_port', listen_port)
				.whereNot('id', req.params.id)
				.first();

			if (existing) {
				return res.status(400).json({ success: false, message: `Port ${listen_port} is already in use` });
			}
		}

		const updatedForward = await Layer4Forward.query().patchAndFetchById(req.params.id, {
			listen_port,
			upstream_host,
			upstream_port,
			protocol,
			name,
			description,
			enabled,
		});

		if (!updatedForward) {
			return res.status(404).json({ success: false, message: 'Layer 4 forward not found' });
		}

		await regenerateCaddyfile();

		res.json({ success: true, message: 'Layer 4 forward updated successfully', data: updatedForward });
	} catch (error) {
		signale.error('Error updating Layer 4 forward:', error);
		res.status(400).json({ success: false, message: error.message });
	}
});

// Delete a Layer 4 forward
router.delete('/:id', authenticate, async (req, res) => {
	try {
		const deletedCount = await Layer4Forward.query().deleteById(req.params.id);
		if (deletedCount === 0) {
			return res.status(404).json({ success: false, message: 'Layer 4 forward not found' });
		}

		await regenerateCaddyfile();

		res.json({ success: true, message: 'Layer 4 forward deleted successfully' });
	} catch (error) {
		signale.error('Error deleting Layer 4 forward:', error);
		res.status(500).json({ success: false, message: 'Error deleting Layer 4 forward', error: error.message });
	}
});

// Toggle enable/disable status
router.patch('/:id/toggle', authenticate, async (req, res) => {
	try {
		const forward = await Layer4Forward.query().findById(req.params.id);
		if (!forward) {
			return res.status(404).json({ success: false, message: 'Layer 4 forward not found' });
		}

		const updatedForward = await Layer4Forward.query().patchAndFetchById(req.params.id, {
			enabled: !forward.enabled,
		});

		await regenerateCaddyfile();

		res.json({ success: true, message: 'Layer 4 forward status updated successfully', data: updatedForward });
	} catch (error) {
		signale.error('Error toggling Layer 4 forward status:', error);
		res.status(500).json({ success: false, message: 'Error toggling Layer 4 forward status', error: error.message });
	}
});

// Helper function to regenerate Caddyfile
async function regenerateCaddyfile() {
	try {
		const proxyHosts = await ProxyHost.query().where('enabled', true);
		const redirectionHosts = await RedirectionHost.query().where('enabled', true);
		const layer4Forwards = await Layer4Forward.query().where('enabled', true);

		const generator = new CaddyfileGenerator(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
		const result = await generator.generateAndWrite(proxyHosts, redirectionHosts, layer4Forwards);

		if (result.valid) {
			// Reload Caddy
		const { systemctl } = await import('../utils/systemctl.js');
		try {
			await systemctl('reload', 'caddy');
				result.reloaded = true;
			} catch (reloadErr) {
				result.reloaded = false;
				result.reloadError = reloadErr.message;
			}
		}

		return result;
	} catch (err) {
		signale.error('Failed to regenerate Caddyfile:', err);
		throw err;
	}
}

export default router;

