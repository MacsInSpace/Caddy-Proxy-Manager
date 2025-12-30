import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Login
router.post('/login', async (req, res) => {
	try {
		const { email, password } = req.body;
		
		if (!email || !password) {
			return res.status(400).json({
				success: false,
				message: 'Email and password are required',
			});
		}

		const user = await User.query().findOne({ email });
		
		if (!user) {
			return res.status(401).json({
				success: false,
				message: 'Invalid credentials',
			});
		}

		if (user.is_disabled) {
			return res.status(401).json({
				success: false,
				message: 'Account is disabled',
			});
		}

		// Check if user is allowed to manage Caddy Proxy Manager
		if (!user.can_manage_caddy) {
			return res.status(403).json({
				success: false,
				message: 'This account does not have permission to access Caddy Proxy Manager. It can only be used for basic authentication on proxy hosts.',
			});
		}

		const isValid = await user.verifyPassword(password);
		
		if (!isValid) {
			return res.status(401).json({
				success: false,
				message: 'Invalid credentials',
			});
		}

		// Update last login
		await User.query()
			.patch({ updated_at: new Date().toISOString() })
			.findById(user.id);

		// Generate JWT token
		const token = jwt.sign(
			{ id: user.id, email: user.email },
			process.env.JWT_SECRET,
			{ expiresIn: process.env.JWT_EXPIRATION || '24h' }
		);

		res.json({
			success: true,
			data: {
				token,
				user: user.$formatJson(user),
			},
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
	try {
		res.json({
			success: true,
			data: req.user.$formatJson(req.user),
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Logout (client-side token removal, but we can invalidate if needed)
router.post('/logout', authenticate, (req, res) => {
	res.json({
		success: true,
		message: 'Logged out successfully',
	});
});

export default router;
