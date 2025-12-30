import express from 'express';
import authRoutes from './auth.js';
import userRoutes from './users.js';
import proxyHostRoutes from './proxy-hosts.js';
import redirectionHostRoutes from './redirection-hosts.js';
import accessListRoutes from './access-lists.js';
import caddyRoutes from './caddy.js';
import layer4ForwardRoutes from './layer4-forwards.js';
import metricsRoutes from './metrics.js';

const router = express.Router();

// Mount route modules
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/proxy-hosts', proxyHostRoutes);
router.use('/redirection-hosts', redirectionHostRoutes);
router.use('/access-lists', accessListRoutes);
router.use('/caddy', caddyRoutes);
router.use('/layer4-forwards', layer4ForwardRoutes);
router.use('/metrics', metricsRoutes);

export default router;

