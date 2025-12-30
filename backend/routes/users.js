import express from 'express';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import signale from 'signale';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all users
router.get('/', async (req, res) => {
	try {
		const users = await User.query()
			.orderBy('created_at', 'desc');
		
		res.json({
			success: true,
			data: users,
		});
	} catch (err) {
		signale.error('Error fetching users:', err);
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Get single user
router.get('/:id', async (req, res) => {
	try {
		const user = await User.query().findById(req.params.id);
		
		if (!user) {
			return res.status(404).json({
				success: false,
				message: 'User not found',
			});
		}
		
		res.json({
			success: true,
			data: user,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Create user
router.post('/', async (req, res) => {
	try {
		const { email, password, name } = req.body;
		
		if (!email || !password) {
			return res.status(400).json({
				success: false,
				message: 'Email and password are required',
			});
		}

		// Check if user already exists
		const existing = await User.query().findOne({ email });
		if (existing) {
			return res.status(400).json({
				success: false,
				message: 'User with this email already exists',
			});
		}

		const user = await User.query().insert({
			email,
			password, // Will be hashed by model
			name: name || email.split('@')[0],
		});
		
		res.status(201).json({
			success: true,
			data: user,
		});
	} catch (err) {
		signale.error('Error creating user:', err);
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Update user
router.put('/:id', async (req, res) => {
	try {
		const user = await User.query().findById(req.params.id);
		
		if (!user) {
			return res.status(404).json({
				success: false,
				message: 'User not found',
			});
		}

		const { email, password, name, is_disabled } = req.body;
		const updateData = {};
		
		if (email !== undefined) updateData.email = email;
		if (name !== undefined) updateData.name = name;
		if (is_disabled !== undefined) updateData.is_disabled = is_disabled;
		if (password !== undefined && password.length > 0) {
			updateData.password = password; // Will be hashed by model
		}

		// Check for duplicate email if changing email
		if (email && email !== user.email) {
			const existing = await User.query().findOne({ email });
			if (existing) {
				return res.status(400).json({
					success: false,
					message: 'User with this email already exists',
				});
			}
		}

		const updated = await User.query()
			.patchAndFetchById(req.params.id, updateData);
		
		res.json({
			success: true,
			data: updated,
		});
	} catch (err) {
		signale.error('Error updating user:', err);
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Delete user
router.delete('/:id', async (req, res) => {
	try {
		// Prevent deleting own account
		if (parseInt(req.params.id) === req.user.id) {
			return res.status(400).json({
				success: false,
				message: 'Cannot delete your own account',
			});
		}

		const deleted = await User.query().deleteById(req.params.id);
		
		if (!deleted) {
			return res.status(404).json({
				success: false,
				message: 'User not found',
			});
		}
		
		res.json({
			success: true,
			message: 'User deleted successfully',
		});
	} catch (err) {
		signale.error('Error deleting user:', err);
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

export default router;

