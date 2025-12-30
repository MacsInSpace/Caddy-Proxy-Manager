import express from 'express';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import { authenticate } from '../middleware/auth.js';
import CaddyfileGenerator from '../services/caddyfile-generator.js';
import CaddyfileImporter from '../services/caddyfile-importer.js';
import ProxyHost from '../models/ProxyHost.js';
import RedirectionHost from '../models/RedirectionHost.js';
import Layer4Forward from '../models/Layer4Forward.js';
import LoggingSettings from '../models/LoggingSettings.js';
import { systemctl, isServiceActive, getServiceStatus } from '../utils/systemctl.js';

const execAsync = promisify(exec);
const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Check if Caddy has Layer 4 support
router.get('/layer4-support', async (req, res) => {
	try {
		// First check if layer4 module is available via list-modules
		let hasModule = false;
		try {
			const { stdout: modulesOutput } = await execAsync('caddy list-modules 2>&1');
			hasModule = modulesOutput.includes('layer4') || modulesOutput.includes('caddy.layer4');
		} catch (e) {
			// list-modules might not be available, try other method
		}
		
		// Try to validate a simple Layer 4 config to see if the module is available
		const testConfig = '{\n    layer4 {\n        :1234 {\n            route {\n                proxy {\n                    upstream 127.0.0.1:1234\n                }\n            }\n        }\n    }\n}';
		let validationWorks = false;
		try {
			const { stdout, stderr } = await execAsync(`echo '${testConfig}' | caddy validate --config stdin 2>&1`);
			// If validation succeeds (no error about layer4), it's supported
			validationWorks = !stderr.includes('unrecognized') && !stderr.includes('unknown directive') && !stderr.includes('layer4');
		} catch (err) {
			// Validation failed - check if it's because layer4 is not recognized
			const errorMsg = err.stderr || err.message || '';
			validationWorks = !errorMsg.includes('unrecognized') && !errorMsg.includes('unknown directive') && !errorMsg.includes('layer4');
		}
		
		// Also check Caddy version - Layer 4 support was added in v2.4+
		let version = null;
		let versionSupports = false;
		try {
			const { stdout: versionOutput } = await execAsync('caddy version 2>&1');
			const versionMatch = versionOutput.match(/v?(\d+)\.(\d+)/);
			if (versionMatch) {
				const major = parseInt(versionMatch[1]);
				const minor = parseInt(versionMatch[2]);
				version = `${major}.${minor}`;
				versionSupports = major > 2 || (major === 2 && minor >= 4);
			}
		} catch (e) {
			// Version check failed, but that's okay
		}
		
		// Layer 4 is supported only if module is found OR validation works AND version supports it
		const hasSupport = hasModule || (validationWorks && versionSupports);
		
		res.json({
			success: true,
			hasSupport,
			hasModule,
			validationWorks,
			version,
			versionSupports,
			note: 'Layer 4 support requires Caddy v2.4+ with the layer4 module. If using Caddy from package managers, you may need to install caddy with layer4 support or build from source with the layer4 module.',
		});
	} catch (err) {
		// If we can't check, assume it might not be supported and show the warning
		res.json({
			success: true,
			hasSupport: false,
			hasModule: false,
			validationWorks: false,
			version: null,
			versionSupports: false,
			note: 'Unable to verify Layer 4 support. Please ensure Caddy v2.4+ is installed with Layer 4 module support.',
		});
	}
});

// Get Caddy service status
router.get('/status', async (req, res) => {
	try {
		const isRunning = await isServiceActive('caddy');
		
		// Get detailed systemd status
		const systemdStatus = await getServiceStatus('caddy');
		
		// Check if Caddy is actually responding
		let apiResponding = false;
		let adminApiInfo = null;
		let adminApiError = null;
		try {
			const adminApi = process.env.CADDY_ADMIN_API || 'http://localhost:2019';
			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 second timeout
			
			try {
				// Try /config/ endpoint first (this is a standard admin API endpoint)
				const response = await fetch(`${adminApi}/config/`, {
					signal: controller.signal,
					headers: {
						'Accept': 'application/json',
					}
				});
				clearTimeout(timeoutId);
				apiResponding = response.ok;
				if (response.ok) {
					try {
						const data = await response.json();
						adminApiInfo = { 
							config: 'available',
							message: 'Admin API is responding',
							// Don't include full config as it can be large
						};
					} catch (jsonErr) {
						// Response is OK but not JSON, that's fine
						adminApiInfo = { message: 'Admin API responding (non-JSON response)' };
					}
				} else {
					adminApiError = `HTTP ${response.status}: ${response.statusText}`;
				}
			} catch (fetchErr) {
				clearTimeout(timeoutId);
				if (fetchErr.name === 'AbortError') {
					adminApiError = 'Request timeout';
				} else {
					adminApiError = fetchErr.message;
				}
			}
		} catch (e) {
			adminApiError = e.message || 'Unknown error';
		}
		
		// Get process info
		let processInfo = null;
		if (isRunning) {
			try {
				const { stdout: psOutput } = await execAsync('ps aux | grep "[c]addy" | head -1');
				const parts = psOutput.trim().split(/\s+/);
				if (parts.length >= 11) {
					processInfo = {
						user: parts[0],
						pid: parts[1],
						cpu: parts[2],
						mem: parts[3],
						vsz: parts[4],
						rss: parts[5],
					};
				}
			} catch (e) {
				// Ignore
			}
		}
		
		res.json({
			success: true,
			running: isRunning,
			apiResponding,
			status: isRunning ? 'active' : 'inactive',
			systemdStatus,
			adminApiInfo,
			adminApiError,
			processInfo,
		});
	} catch (err) {
		res.json({
			success: true,
			running: false,
			apiResponding: false,
			status: 'inactive',
			systemdStatus: {},
			adminApiInfo: null,
			adminApiError: err.message,
			processInfo: null,
		});
	}
});

// Get Caddy logs
router.get('/logs', async (req, res) => {
	try {
		const lines = parseInt(req.query.lines) || 100;
		const logType = req.query.type || 'access'; // access, error, or journal
		
		let logContent = '';
		
		if (logType === 'journal') {
			// Get systemd journal logs - use sudo if needed, or try without
			try {
				const { stdout } = await execAsync(`journalctl -u caddy -n ${lines} --no-pager -q`);
				logContent = stdout;
			} catch (err) {
				// Try with sudo if regular command fails
				try {
					const { stdout } = await execAsync(`sudo journalctl -u caddy -n ${lines} --no-pager -q`);
					logContent = stdout;
				} catch (sudoErr) {
					logContent = `Unable to read journal logs. Error: ${sudoErr.message}\n\nYou may need to add the www-data user to the systemd-journal group:\nsudo usermod -aG systemd-journal www-data`;
				}
			}
		} else if (logType === 'access') {
			// Get access log
			const accessLogPath = process.env.CADDY_ACCESS_LOG || '/var/log/caddy/access.log';
			try {
				const { stdout } = await execAsync(`tail -n ${lines} ${accessLogPath}`);
				logContent = stdout;
			} catch (err) {
				// If file doesn't exist, try to get from journal
				const { stdout } = await execAsync(`journalctl -u caddy -n ${lines} --no-pager`);
				logContent = stdout;
			}
		} else if (logType === 'error') {
			// Get error log
			const errorLogPath = process.env.CADDY_ERROR_LOG || '/var/log/caddy/error.log';
			try {
				const { stdout } = await execAsync(`tail -n ${lines} ${errorLogPath}`);
				logContent = stdout;
			} catch (err) {
				// If file doesn't exist, try to get from journal
				const { stdout } = await execAsync(`journalctl -u caddy -n ${lines} --no-pager -p err`);
				logContent = stdout;
			}
		}
		
		res.json({
			success: true,
			logType,
			lines,
			content: logContent,
		});
	} catch (err) {
		res.status(500).json({
			success: false,
			message: err.message,
		});
	}
});

// Start Caddy service
router.post('/start', async (req, res) => {
	try {
		const result = await systemctl('start', 'caddy');
		res.json({ success: true, message: 'Caddy service started' });
	} catch (err) {
		res.status(500).json({ success: false, message: err.message });
	}
});

// Stop Caddy service
router.post('/stop', async (req, res) => {
	try {
		const result = await systemctl('stop', 'caddy');
		res.json({ success: true, message: 'Caddy service stopped' });
	} catch (err) {
		res.status(500).json({ success: false, message: err.message });
	}
});

// Reload Caddy service
router.post('/reload', async (req, res) => {
	try {
		const result = await systemctl('reload', 'caddy');
		res.json({ success: true, message: 'Caddy service reloaded' });
	} catch (err) {
		res.status(500).json({ success: false, message: err.message });
	}
});

// Restart Caddy service
router.post('/restart', async (req, res) => {
	try {
		const result = await systemctl('restart', 'caddy');
		res.json({ success: true, message: 'Caddy service restarted' });
	} catch (err) {
		res.status(500).json({ success: false, message: err.message });
	}
});

// Validate Caddyfile
router.post('/validate', async (req, res) => {
	try {
		const caddyfilePath = process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile';
		const { stdout, stderr } = await execAsync(`caddy validate --config ${caddyfilePath} 2>&1`);
		
		// Check if validation succeeded (look for success indicators)
		const output = stdout + stderr;
		const isValid = output.includes('Valid configuration') || 
		                output.includes('configuration is valid') ||
		                (!output.includes('error') && !output.includes('Error') && !output.includes('invalid'));
		
		// Filter out log permission errors (they're not validation failures)
		let message = output;
		if (output.includes('permission denied') && output.includes('access.log')) {
			// Remove the permission error from the message if validation succeeded
			if (isValid) {
				message = output.replace(/Error:.*permission denied.*access\.log[^\n]*/g, '').trim();
				if (!message || message.length === 0) {
					message = 'Caddyfile is valid (log permission warning ignored)';
				}
			}
		}
		
		// Extract just the validation result if available
		if (output.includes('Valid configuration')) {
			message = 'Valid configuration';
		}
		
		res.json({ 
			success: true, 
			valid: isValid, 
			message: message || 'Caddyfile validation completed' 
		});
	} catch (err) {
		// Check if the error output actually indicates validation success
		const errorOutput = (err.stderr || err.stdout || err.message || '').toString();
		const isValid = errorOutput.includes('Valid configuration') || 
		                errorOutput.includes('configuration is valid');
		
		// If it's just a log permission error but validation succeeded, treat as success
		if (isValid || (errorOutput.includes('permission denied') && errorOutput.includes('access.log'))) {
			res.json({ 
				success: true, 
				valid: true, 
				message: 'Valid configuration (log permission warning ignored)' 
			});
		} else {
			// Extract a clean error message from the validation failure
			let errorMessage = '';
			if (err.stderr) {
				errorMessage = err.stderr.toString();
			} else if (err.stdout) {
				errorMessage = err.stdout.toString();
			} else if (err.message) {
				errorMessage = err.message.toString();
			}
			
			// Clean up the error message
			if (errorMessage) {
				errorMessage = errorMessage
					.replace(/Command failed:.*\n/g, '')
					.replace(/caddy validate.*\n/g, '')
					.trim();
			}
			
			res.json({ 
				success: true, 
				valid: false, 
				message: errorMessage || 'Caddyfile validation failed' 
			});
		}
	}
});

// Get current Caddyfile content
router.get('/caddyfile', async (req, res) => {
	try {
		const caddyfilePath = process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile';
		const content = await fs.readFile(caddyfilePath, 'utf-8');
		res.json({ success: true, content });
	} catch (err) {
		res.status(500).json({ success: false, message: err.message });
	}
});

// Format Caddyfile
router.post('/format', async (req, res) => {
	try {
		const caddyfilePath = process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile';
		// Use sudo to write to the Caddyfile (owned by root)
		let stdout, stderr;
		try {
			({ stdout, stderr } = await execAsync(`/usr/bin/sudo caddy fmt --overwrite ${caddyfilePath}`));
		} catch (sudoErr) {
			// If sudo fails, try without sudo (in case running as root)
			({ stdout, stderr } = await execAsync(`caddy fmt --overwrite ${caddyfilePath}`));
		}
		res.json({ success: true, message: stdout || 'Caddyfile formatted successfully' });
	} catch (err) {
		res.status(500).json({ 
			success: false, 
			message: err.stderr || err.message || 'Formatting failed' 
		});
	}
});

// Regenerate Caddyfile from database
router.post('/regenerate', async (req, res) => {
	try {
		const ProxyHost = (await import('../models/ProxyHost.js')).default;
		const RedirectionHost = (await import('../models/RedirectionHost.js')).default;
		const Layer4Forward = (await import('../models/Layer4Forward.js')).default;
		
		const proxyHosts = await ProxyHost.query().where('enabled', true);
		const redirectionHosts = await RedirectionHost.query().where('enabled', true);
		const layer4Forwards = await Layer4Forward.query().where('enabled', true);
		
		const generator = new CaddyfileGenerator(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
		const result = await generator.generateAndWrite(proxyHosts, redirectionHosts, layer4Forwards);
		
		if (result.valid) {
			// Reload Caddy
			try {
				await systemctl('reload', 'caddy');
				result.reloaded = true;
			} catch (reloadErr) {
				result.reloaded = false;
				result.reloadError = reloadErr.message;
			}
		}
		
		res.json(result);
	} catch (err) {
		res.status(500).json({ 
			success: false, 
			valid: false, 
			message: err.message 
		});
	}
});

// Import Caddyfile from current file
router.post('/import', async (req, res) => {
	try {
		const importer = new CaddyfileImporter(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
		const result = await importer.import();
		
		if (result.success) {
			// Regenerate Caddyfile to include imported hosts
			const proxyHosts = await ProxyHost.query().where('enabled', true);
			const redirectionHosts = await RedirectionHost.query().where('enabled', true);
			const layer4Forwards = await Layer4Forward.query().where('enabled', true);
			
			const generator = new CaddyfileGenerator(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
			const genResult = await generator.generateAndWrite(proxyHosts, redirectionHosts, layer4Forwards);
			
			// Validate Caddyfile before attempting reload
			if (!genResult.valid) {
				result.warnings = result.warnings || [];
				result.warnings.push(`Caddyfile validation failed: ${genResult.message}. Caddy was not reloaded. Please fix the Caddyfile errors before reloading.`);
			} else {
				// Reload Caddy only if validation passed
				try {
					await systemctl('reload', 'caddy');
				} catch (reloadErr) {
					// Reload error is not critical, but add to warnings
					result.warnings = result.warnings || [];
					// Get more detailed error message
					let errorMsg = reloadErr.message || 'Unknown error';
					if (reloadErr.stderr) {
						errorMsg = reloadErr.stderr.toString().trim();
					} else if (reloadErr.stdout) {
						errorMsg = reloadErr.stdout.toString().trim();
					}
					
					// Try to get more details from systemctl status
					try {
						const { exec } = await import('child_process');
						const { promisify } = await import('util');
						const execAsync = promisify(exec);
						const { stdout: statusOutput } = await execAsync('systemctl status caddy.service --no-pager -l 2>&1 || true');
						const statusLines = statusOutput.split('\n').slice(0, 10).join('\n');
						errorMsg += `\n\nSystemctl status:\n${statusLines}`;
					} catch (statusErr) {
						// Ignore status check errors
					}
					
					result.warnings.push(`Caddy reload failed: ${errorMsg}. You may need to manually reload Caddy or check the Caddyfile for errors.`);
				}
			}
		}
		
		res.json(result);
	} catch (err) {
		signale.error('Import failed:', err);
		res.status(500).json({
			success: false,
			imported: { proxyHosts: 0, redirections: 0, layer4Forwards: 0 },
			skipped: { proxyHosts: [], redirections: [], layer4Forwards: [] },
			errors: [err.message],
			warnings: [],
		});
	}
});

// Import Caddyfile from uploaded file content
router.post('/import-file', async (req, res) => {
	try {
		const { content } = req.body;
		
		if (!content || typeof content !== 'string') {
			return res.status(400).json({
				success: false,
				imported: { proxyHosts: 0, redirections: 0, layer4Forwards: 0 },
				skipped: { proxyHosts: [], redirections: [], layer4Forwards: [] },
				errors: ['Caddyfile content is required'],
				warnings: [],
			});
		}
		
		// Write content to a temporary file
		const tempPath = `/tmp/caddyfile-import-${Date.now()}.tmp`;
		await fs.writeFile(tempPath, content, 'utf8');
		
		try {
			const importer = new CaddyfileImporter(tempPath);
			const result = await importer.import();
			
			if (result.success) {
				// Regenerate Caddyfile to include imported hosts
				const proxyHosts = await ProxyHost.query().where('enabled', true);
				const redirectionHosts = await RedirectionHost.query().where('enabled', true);
				const layer4Forwards = await Layer4Forward.query().where('enabled', true);
				
				const generator = new CaddyfileGenerator(process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile');
				const genResult = await generator.generateAndWrite(proxyHosts, redirectionHosts, layer4Forwards);
				
				// Validate Caddyfile before attempting reload
				if (!genResult.valid) {
					result.warnings = result.warnings || [];
					result.warnings.push(`Caddyfile validation failed: ${genResult.message}. Caddy was not reloaded. Please fix the Caddyfile errors before reloading.`);
				} else {
					// Reload Caddy only if validation passed
					try {
						await systemctl('reload', 'caddy');
					} catch (reloadErr) {
						result.warnings = result.warnings || [];
						let errorMsg = reloadErr.message || 'Unknown error';
						if (reloadErr.stderr) {
							errorMsg = reloadErr.stderr.toString().trim();
						} else if (reloadErr.stdout) {
							errorMsg = reloadErr.stdout.toString().trim();
						}
						
						// Try to get more details from systemctl status
						try {
							const { exec } = await import('child_process');
							const { promisify } = await import('util');
							const execAsync = promisify(exec);
							const { stdout: statusOutput } = await execAsync('systemctl status caddy.service --no-pager -l 2>&1 || true');
							const statusLines = statusOutput.split('\n').slice(0, 10).join('\n');
							errorMsg += `\n\nSystemctl status:\n${statusLines}`;
						} catch (statusErr) {
							// Ignore status check errors
						}
						
						result.warnings.push(`Caddy reload failed: ${errorMsg}. You may need to manually reload Caddy or check the Caddyfile for errors.`);
					}
				}
			}
			
			// Clean up temp file
			await fs.unlink(tempPath).catch(() => {});
			
			res.json(result);
		} catch (importErr) {
			// Clean up temp file on error
			await fs.unlink(tempPath).catch(() => {});
			throw importErr;
		}
	} catch (err) {
		signale.error('Import from file failed:', err);
		res.status(500).json({
			success: false,
			imported: { proxyHosts: 0, redirections: 0, layer4Forwards: 0 },
			skipped: { proxyHosts: [], redirections: [], layer4Forwards: [] },
			errors: [err.message],
			warnings: [],
		});
	}
});

// Export Caddyfile as downloadable file
router.get('/export', async (req, res) => {
	try {
		const caddyfilePath = process.env.CADDYFILE_PATH || '/etc/caddy/Caddyfile';
		const content = await fs.readFile(caddyfilePath, 'utf8');
		
		res.setHeader('Content-Type', 'text/plain');
		res.setHeader('Content-Disposition', 'attachment; filename="Caddyfile"');
		res.send(content);
	} catch (err) {
		signale.error('Export failed:', err);
		res.status(500).json({
			success: false,
			message: err.message || 'Failed to export Caddyfile',
		});
	}
});

// Get logging settings
router.get('/logging', async (req, res) => {
	try {
		const settings = await LoggingSettings.getSettings();
		res.json(settings);
	} catch (error) {
		console.error('Error fetching logging settings:', error);
		res.status(500).json({ error: 'Failed to fetch logging settings' });
	}
});

// Update logging settings
router.put('/logging', async (req, res) => {
	try {
		const data = req.body;
		// Validate required fields
		if (data.output === 'file' && !data.file_path) {
			return res.status(400).json({ error: 'file_path is required when output is file' });
		}
		
		await LoggingSettings.updateSettings(data);
		const updated = await LoggingSettings.getSettings();
		res.json(updated);
	} catch (error) {
		console.error('Error updating logging settings:', error);
		res.status(500).json({ error: 'Failed to update logging settings' });
	}
});

export default router;
