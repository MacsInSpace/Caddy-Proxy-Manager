import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * JWT Authentication Middleware
 */
export const authenticate = async (req, res, next) => {
	try {
		const authHeader = req.headers.authorization;
		
		if (!authHeader || !authHeader.startsWith('Bearer ')) {
			return res.status(401).json({
				success: false,
				message: 'No token provided',
			});
		}

		const token = authHeader.substring(7);
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		
		const user = await User.query().findById(decoded.id);
		if (!user || user.is_disabled) {
			return res.status(401).json({
				success: false,
				message: 'Invalid or disabled user',
			});
		}

		// Check if user is allowed to manage Caddy Proxy Manager
		if (!user.can_manage_caddy) {
			return res.status(403).json({
				success: false,
				message: 'This account does not have permission to access Caddy Proxy Manager',
			});
		}

		req.user = user;
		next();
	} catch (err) {
		return res.status(401).json({
			success: false,
			message: 'Invalid token',
		});
	}
};

/**
 * Optional authentication - doesn't fail if no token
 */
export const optionalAuth = async (req, res, next) => {
	try {
		const authHeader = req.headers.authorization;
		if (authHeader && authHeader.startsWith('Bearer ')) {
			const token = authHeader.substring(7);
			const decoded = jwt.verify(token, process.env.JWT_SECRET);
			const user = await User.query().findById(decoded.id);
			if (user && !user.is_disabled) {
				req.user = user;
			}
		}
		next();
	} catch (err) {
		// Continue without auth
		next();
	}
};

