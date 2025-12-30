import express from 'express';
import { exec } from 'child_process';
import { promisify } from 'util';
import { authenticate } from '../middleware/auth.js';
import ProxyHost from '../models/ProxyHost.js';
import RedirectionHost from '../models/RedirectionHost.js';
import signale from 'signale';

const execAsync = promisify(exec);
const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * Parse Caddy access logs to extract domain access statistics
 * @param {string} logContent - Raw log content from Caddy
 * @returns {Object} Domain access statistics
 */
function parseAccessLogs(logContent) {
	const domainStats = {};
	const lines = logContent.split('\n').filter(line => line.trim());
	
	for (const line of lines) {
		// Caddy access logs typically have format like:
		// {"level":"info","ts":...,"msg":"handled request","request":{"method":"GET","uri":"/","headers":{"Host":["example.com"]},"remote_addr":"..."},"duration":0.001}
		try {
			const logEntry = JSON.parse(line);
			if (logEntry.request && logEntry.request.headers && logEntry.request.headers.Host) {
				const host = Array.isArray(logEntry.request.headers.Host) 
					? logEntry.request.headers.Host[0] 
					: logEntry.request.headers.Host;
				
				if (host) {
					if (!domainStats[host]) {
						domainStats[host] = {
							domain: host,
							requests: 0,
							bytes: 0,
							statusCodes: {},
							methods: {},
						};
					}
					
					domainStats[host].requests++;
					
					// Extract status code if available
					if (logEntry.status) {
						const status = Math.floor(logEntry.status / 100) * 100; // Group by 100s
						domainStats[host].statusCodes[status] = (domainStats[host].statusCodes[status] || 0) + 1;
					}
					
					// Extract method if available
					if (logEntry.request && logEntry.request.method) {
						const method = logEntry.request.method;
						domainStats[host].methods[method] = (domainStats[host].methods[method] || 0) + 1;
					}
					
					// Extract bytes if available
					if (logEntry.size) {
						domainStats[host].bytes += parseInt(logEntry.size) || 0;
					}
				}
			}
		} catch (e) {
			// Skip non-JSON lines or malformed entries
			continue;
		}
	}
	
	return Object.values(domainStats).sort((a, b) => b.requests - a.requests);
}

/**
 * Get domain access metrics from Caddy logs
 */
router.get('/domains', async (req, res) => {
	try {
		const { hours = 24, limit = 50 } = req.query;
		const accessLogPath = process.env.CADDY_ACCESS_LOG || '/var/log/caddy/access.log';
		
		// Try to read access log file
		let logContent = '';
		try {
			// Use tail to get recent logs (approximate based on hours)
			// Rough estimate: 1000 lines per hour for busy sites
			const lines = Math.min(parseInt(hours) * 1000, 10000);
			const { stdout } = await execAsync(`tail -n ${lines} ${accessLogPath} 2>/dev/null || echo ''`);
			logContent = stdout;
		} catch (err) {
			// If file doesn't exist or can't read, try journalctl
			try {
				const { stdout } = await execAsync(`journalctl -u caddy -n 1000 --no-pager -q 2>/dev/null || echo ''`);
				logContent = stdout;
			} catch (journalErr) {
				signale.warn('Could not read Caddy logs:', journalErr.message);
			}
		}
		
		if (!logContent || logContent.trim().length === 0) {
			return res.json({
				success: true,
				data: [],
				message: 'No log data available',
			});
		}
		
		const domainStats = parseAccessLogs(logContent);
		const limited = domainStats.slice(0, parseInt(limit));
		
		// Get all configured domains for reference
		const proxyHosts = await ProxyHost.query().where('enabled', true);
		const redirectionHosts = await RedirectionHost.query().where('enabled', true);
		
		const allConfiguredDomains = new Set();
		proxyHosts.forEach(host => {
			host.getDomainNamesArray().forEach(domain => allConfiguredDomains.add(domain));
		});
		redirectionHosts.forEach(host => {
			host.getDomainNamesArray().forEach(domain => allConfiguredDomains.add(domain));
		});
		
		// Mark which domains are configured
		limited.forEach(stat => {
			stat.configured = allConfiguredDomains.has(stat.domain);
		});
		
		res.json({
			success: true,
			data: limited,
			total: domainStats.length,
			period: `${hours} hours`,
		});
	} catch (err) {
		signale.error('Error fetching domain metrics:', err);
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

export default router;

