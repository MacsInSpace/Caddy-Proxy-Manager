import dotenv from 'dotenv';
import express from 'express';
import bodyParser from 'body-parser';
import compression from 'compression';
import cors from 'cors';
import signale from 'signale';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import db from './db.js';
import routes from './routes/main.js';
import User from './models/User.js';
import ProxyHost from './models/ProxyHost.js';
import RedirectionHost from './models/RedirectionHost.js';
import AccessList from './models/AccessList.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(compression());
app.use(cors({
	origin: process.env.CORS_ORIGIN || '*',
	credentials: true,
}));
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/api/health', (req, res) => {
	res.json({
		status: 'ok',
		message: 'Caddy Proxy Manager API is running',
		timestamp: new Date().toISOString(),
	});
});

// API routes
app.use('/api', routes);

// Error handling
app.use((err, req, res, next) => {
	signale.error('Error:', err);
	res.status(err.status || 500).json({
		success: false,
		message: err.message || 'Internal Server Error',
		error: process.env.NODE_ENV === 'development' ? err.stack : undefined,
	});
});

// 404 handler
app.use((req, res) => {
	res.status(404).json({
		success: false,
		message: `Route not found: ${req.originalUrl}`,
	});
});

// Initialize database and start server
db.migrate()
	.then(async () => {
		// Create default admin user if no users exist
		const userCount = await User.query().resultSize();
		if (userCount === 0) {
			signale.info('No users found. Creating default admin user...');
			try {
				await User.query().insert({
					email: 'admin@localhost',
					password: 'changeme', // Will be hashed by model
					name: 'Administrator',
					is_disabled: false,
					can_manage_caddy: true, // Default admin can manage Caddy
				});
				signale.success('Default admin user created: admin@localhost / changeme');
				signale.warn('⚠️  Please change the default password immediately!');
			} catch (err) {
				signale.error('Failed to create default user:', err.message);
				// Continue anyway - user can create via API
			}
		}
		
		app.listen(PORT, () => {
			signale.success(`Caddy Proxy Manager API server listening on port ${PORT}`);
		});
	})
	.catch((err) => {
		signale.error('Failed to start server:', err);
		process.exit(1);
	});

export default app;

