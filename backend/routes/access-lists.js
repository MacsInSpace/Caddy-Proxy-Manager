import express from 'express';
import AccessList from '../models/AccessList.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all access lists
router.get('/', async (req, res) => {
	try {
		const lists = await AccessList.query()
			.orderBy('created_at', 'desc');
		
		res.json({
			success: true,
			data: lists,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Get single access list
router.get('/:id', async (req, res) => {
	try {
		const list = await AccessList.query()
			.findById(req.params.id);
		
		if (!list) {
			return res.status(404).json({
				success: false,
				message: 'Access list not found',
			});
		}
		
		res.json({
			success: true,
			data: list,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Create access list
router.post('/', async (req, res) => {
	try {
		const data = req.body;
		
		if (!data.name) {
			return res.status(400).json({
				success: false,
				message: 'Missing required field: name',
			});
		}

		// Ensure clients is an array
		if (data.clients && typeof data.clients === 'string') {
			try {
				data.clients = JSON.parse(data.clients);
			} catch (e) {
				data.clients = [data.clients];
			}
		}

		const list = await AccessList.query().insert(data);
		
		res.status(201).json({
			success: true,
			data: list,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Update access list
router.put('/:id', async (req, res) => {
	try {
		const list = await AccessList.query().findById(req.params.id);
		
		if (!list) {
			return res.status(404).json({
				success: false,
				message: 'Access list not found',
			});
		}

		const data = req.body;
		
		// Parse JSON fields if needed
		if (data.clients && typeof data.clients === 'string') {
			try {
				data.clients = JSON.parse(data.clients);
			} catch (e) {
				data.clients = [data.clients];
			}
		}

		const updated = await AccessList.query()
			.patchAndFetchById(req.params.id, data);
		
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

// Delete access list
router.delete('/:id', async (req, res) => {
	try {
		const deleted = await AccessList.query().deleteById(req.params.id);
		
		if (!deleted) {
			return res.status(404).json({
				success: false,
				message: 'Access list not found',
			});
		}
		
		res.json({
			success: true,
			message: 'Access list deleted',
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

export default router;
