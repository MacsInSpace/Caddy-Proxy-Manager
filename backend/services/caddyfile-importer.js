import fs from 'fs/promises';
import signale from 'signale';
import ProxyHost from '../models/ProxyHost.js';
import RedirectionHost from '../models/RedirectionHost.js';
import Layer4Forward from '../models/Layer4Forward.js';
import LoggingSettings from '../models/LoggingSettings.js';

/**
 * Service to import existing Caddyfile configuration into the database
 */
class CaddyfileImporter {
	constructor(caddyfilePath = '/etc/caddy/Caddyfile') {
		this.caddyfilePath = caddyfilePath;
	}

	/**
	 * Parse and import Caddyfile
	 * @returns {Promise<{success: boolean, imported: {proxyHosts: number, redirections: number, layer4Forwards: number}, skipped: {proxyHosts: Array, redirections: Array, layer4Forwards: Array}, errors: Array, warnings: Array}>}
	 */
	async import() {
		try {
			const content = await fs.readFile(this.caddyfilePath, 'utf8');
			const result = {
				success: true,
				imported: {
					proxyHosts: 0,
					redirections: 0,
					layer4Forwards: 0,
				},
				skipped: {
					proxyHosts: [],
					redirections: [],
					layer4Forwards: [],
				},
				errors: [],
				warnings: [],
			};

			// Parse proxy hosts
			const parseResult = this.parseProxyHosts(content);
			const proxyHosts = parseResult.hosts || [];
			result.warnings.push(...(parseResult.warnings || []));
			
			for (const host of proxyHosts) {
				try {
					const domainNames = Array.isArray(host.domain_names) ? host.domain_names : JSON.parse(host.domain_names || '[]');
					
					// Check if any domain already exists (check all domains, not just first)
					// Get all existing hosts once and check their domain names
					let existing = null;
					const allHosts = await ProxyHost.query();
					// Create a set of all existing domains for fast lookup
					const existingDomainsSet = new Set();
					const domainToHostMap = new Map();
					for (const existingHost of allHosts) {
						const existingDomains = existingHost.getDomainNamesArray ? existingHost.getDomainNamesArray() :
							(Array.isArray(existingHost.domain_names) ? existingHost.domain_names : JSON.parse(existingHost.domain_names || '[]'));
						for (const domain of existingDomains) {
							existingDomainsSet.add(domain);
							domainToHostMap.set(domain, existingHost);
						}
					}
					// Check if any of the new domains already exist
					for (const newDomain of domainNames) {
						if (existingDomainsSet.has(newDomain)) {
							existing = domainToHostMap.get(newDomain);
							break;
						}
					}
					
					if (existing) {
						// Update existing host with imported data (including custom headers)
						// Preserve some fields that shouldn't be overwritten
						const updateData = {
							...host,
							id: existing.id, // Keep existing ID
							created_at: existing.created_at, // Preserve original creation time
						};
						delete updateData.domain_names; // Don't update domain_names if they match
						
						// Ensure custom headers are JSON strings (not objects) for database storage
						if (updateData.custom_headers_up && typeof updateData.custom_headers_up === 'object') {
							updateData.custom_headers_up = JSON.stringify(updateData.custom_headers_up);
						}
						if (updateData.custom_headers_down && typeof updateData.custom_headers_down === 'object') {
							updateData.custom_headers_down = JSON.stringify(updateData.custom_headers_down);
						}
						
						await ProxyHost.query()
							.findById(existing.id)
							.patch(updateData);
						
						result.imported.proxyHosts++;
						signale.success(`Updated proxy host: ${domainNames.join(', ')}`);
					} else {
						// Ensure custom headers are JSON strings (not objects) for database storage
						const insertData = { ...host };
						if (insertData.custom_headers_up && typeof insertData.custom_headers_up === 'object') {
							insertData.custom_headers_up = JSON.stringify(insertData.custom_headers_up);
						}
						if (insertData.custom_headers_down && typeof insertData.custom_headers_down === 'object') {
							insertData.custom_headers_down = JSON.stringify(insertData.custom_headers_down);
						}
						await ProxyHost.query().insert(insertData);
						result.imported.proxyHosts++;
						signale.success(`Imported proxy host: ${domainNames.join(', ')}`);
					}
				} catch (err) {
					const domainNames = Array.isArray(host.domain_names) ? host.domain_names : JSON.parse(host.domain_names || '[]');
					result.errors.push(`Failed to import proxy host ${domainNames.join(', ')}: ${err.message}`);
					signale.error(`Failed to import proxy host ${domainNames.join(', ')}:`, err);
				}
			}

			// Parse redirections
			const redirParseResult = this.parseRedirections(content);
			const redirections = redirParseResult.redirections || [];
			result.warnings.push(...(redirParseResult.warnings || []));
			
			for (const redir of redirections) {
				try {
					const domainNames = Array.isArray(redir.domain_names) ? redir.domain_names : JSON.parse(redir.domain_names || '[]');
					
					// Check if any domain already exists
					let existing = null;
					for (const domain of domainNames) {
						existing = await RedirectionHost.query()
							.whereRaw("json_extract(domain_names, '$') LIKE ?", [`%"${domain}"%`])
							.first();
						if (existing) break;
					}
					
					if (existing) {
						// Update existing redirection
						const updateData = {
							...redir,
							id: existing.id,
							created_at: existing.created_at,
						};
						delete updateData.domain_names;
						
						await RedirectionHost.query()
							.findById(existing.id)
							.patch(updateData);
						
						result.imported.redirections++;
						signale.success(`Updated redirection: ${domainNames.join(', ')}`);
					} else {
						await RedirectionHost.query().insert(redir);
						result.imported.redirections++;
						signale.success(`Imported redirection: ${domainNames.join(', ')}`);
					}
				} catch (err) {
					const domainNames = Array.isArray(redir.domain_names) ? redir.domain_names : JSON.parse(redir.domain_names || '[]');
					result.errors.push(`Failed to import redirection ${domainNames.join(', ')}: ${err.message}`);
					signale.error(`Failed to import redirection ${domainNames.join(', ')}:`, err);
				}
			}

			// Parse Layer 4 forwards
			const layer4ParseResult = this.parseLayer4Forwards(content);
			const layer4Forwards = layer4ParseResult.forwards || [];
			result.warnings.push(...(layer4ParseResult.warnings || []));
			
			for (const forward of layer4Forwards) {
				try {
					const existing = await Layer4Forward.query()
						.where('listen_port', forward.listen_port)
						.first();
					
					if (existing) {
						result.skipped.layer4Forwards.push({
							port: forward.listen_port,
							reason: 'Port already exists in database',
						});
						continue;
					}
					
					await Layer4Forward.query().insert(forward);
					result.imported.layer4Forwards++;
					signale.success(`Imported Layer 4 forward: port ${forward.listen_port}`);
				} catch (err) {
					result.errors.push(`Failed to import Layer 4 forward port ${forward.listen_port}: ${err.message}`);
					signale.error(`Failed to import Layer 4 forward port ${forward.listen_port}:`, err);
				}
			}

			// Parse and import logging settings
			try {
				const loggingSettings = this.parseLogging(content);
				if (loggingSettings) {
					await LoggingSettings.updateSettings(loggingSettings);
					result.warnings.push('Logging settings imported from Caddyfile');
					signale.success('Imported logging settings');
				}
			} catch (err) {
				result.warnings.push(`Failed to import logging settings: ${err.message}`);
				signale.warn('Failed to import logging settings:', err);
			}

			// Log summary
			signale.info(`Import complete: ${result.imported.proxyHosts} proxy hosts, ${result.imported.redirections} redirections, ${result.imported.layer4Forwards} Layer 4 forwards`);
			if (result.skipped.proxyHosts.length > 0 || result.skipped.redirections.length > 0 || result.skipped.layer4Forwards.length > 0) {
				signale.warn(`Skipped: ${result.skipped.proxyHosts.length} proxy hosts, ${result.skipped.redirections.length} redirections, ${result.skipped.layer4Forwards.length} Layer 4 forwards`);
			}

			return result;
		} catch (err) {
			signale.error('Failed to import Caddyfile:', err);
			return {
				success: false,
				imported: { proxyHosts: 0, redirections: 0, layer4Forwards: 0 },
				skipped: { proxyHosts: [], redirections: [], layer4Forwards: [] },
				errors: [err.message],
				warnings: [],
			};
		}
	}

	/**
	 * Parse proxy hosts from Caddyfile
	 * @param {string} content - Caddyfile content
	 * @returns {{hosts: Array, warnings: Array}} Array of proxy host objects and warnings
	 */
	parseProxyHosts(content) {
		const hosts = [];
		const warnings = [];
		
		// Match domain blocks - more robust pattern that handles nested braces
		// We'll match domain line and then find the matching closing brace
		const lines = content.split('\n');
		let i = 0;
		
		while (i < lines.length) {
			const line = lines[i].trim();
			
			// Skip comments, empty lines, snippets, and special blocks
			if (!line || line.startsWith('#') || line.startsWith('(') || line.startsWith('{') || line.startsWith('}')) {
				i++;
				continue;
			}
			
			// Check if this line starts a domain block (contains domain names and opening brace)
			const domainMatch = line.match(/^([a-zA-Z0-9._:-]+(?:\s+[a-zA-Z0-9._:-]+)*)\s*\{/);
			if (!domainMatch) {
				i++;
				continue;
			}
			
			const domains = domainMatch[1].trim().split(/\s+/).filter(d => d);
			
			// Skip snippets, special ports, and frontend/API
			if (domains[0].startsWith('(') || domains[0] === ':80' || domains[0].startsWith(':')) {
				i++;
				continue;
			}
			
			// Find the matching closing brace for this block
			let braceCount = 1;
			let blockContent = '';
			let j = i + 1;
			
			while (j < lines.length && braceCount > 0) {
				const blockLine = lines[j];
				blockContent += blockLine + '\n';
				
				// Count braces (simple approach - may need improvement for strings/comments)
				for (const char of blockLine) {
					if (char === '{') braceCount++;
					if (char === '}') braceCount--;
					if (braceCount === 0) break;
				}
				j++;
			}
			
			// Check if this block contains reverse_proxy
			if (!blockContent.includes('reverse_proxy')) {
				i = j;
				continue;
			}
			
			try {
				// Extract reverse_proxy configuration
				const reverseProxyMatch = blockContent.match(/reverse_proxy\s+([^\s{]+(?:\s+[^\s{]+)*)\s*\{([^}]*)\}/s);
				if (!reverseProxyMatch) {
					warnings.push(`Could not parse reverse_proxy for ${domains.join(', ')} - skipping`);
					i = j;
					continue;
				}
				
				const upstream = reverseProxyMatch[1].trim();
				const proxyConfig = reverseProxyMatch[2] || '';
				
				// Parse upstream (can be http://host:port, https://host:port, or just host:port)
				let forwardHost, forwardPort, forwardScheme = 'http';
				if (upstream.startsWith('http://')) {
					forwardScheme = 'http';
					const parts = upstream.replace('http://', '').split(':');
					forwardHost = parts[0];
					forwardPort = parseInt(parts[1]) || 80;
				} else if (upstream.startsWith('https://')) {
					forwardScheme = 'https';
					const parts = upstream.replace('https://', '').split(':');
					forwardHost = parts[0];
					forwardPort = parseInt(parts[1]) || 443;
				} else {
					const parts = upstream.split(':');
					forwardHost = parts[0];
					forwardPort = parseInt(parts[1]) || 80;
				}
				
				if (!forwardHost || !forwardPort) {
					warnings.push(`Invalid upstream format for ${domains.join(', ')}: ${upstream} - skipping`);
					i = j;
					continue;
				}
				
				// Check for TLS insecure skip verify
				const tlsInsecure = proxyConfig.includes('tls_insecure_skip_verify');
				
				// Check for WebSocket support
				const websocketsEnabled = proxyConfig.includes('Upgrade') || blockContent.includes('Upgrade');
				
				// Check for import statements (snippets)
				const imports = [];
				if (blockContent.includes('import noh3')) imports.push('noh3');
				if (blockContent.includes('import auth_external')) imports.push('auth_external');
				if (blockContent.includes('import force_h1')) imports.push('force_h1');
				
				// Extract custom headers (both header_up and header_down)
				// Look in the entire block content, not just proxyConfig, to catch all headers
				// IMPORTANT: Anything beyond the basic reverse_proxy directive is considered custom
				// So we import ALL headers from the Caddyfile, not just "non-standard" ones
				const customHeadersUp = {};
				const customHeadersDown = {};
				
				// Extract header_up directives from the entire block
				// Pattern: header_up Key Value (where Value can contain spaces, special chars, and Caddy placeholders)
				// Match lines like: "        header_up X-Custom-Header value" or "        header_up X-Custom-Header {host}"
				const headerUpRegex = /^\s*header_up\s+([^\s{]+)\s+(.+)$/gm;
				let headerUpMatch;
				while ((headerUpMatch = headerUpRegex.exec(blockContent)) !== null) {
					const key = headerUpMatch[1].trim();
					let value = headerUpMatch[2].trim();
					// Keep Caddy placeholders like {host}, {remote_host}, etc. - preserve them as-is
					// Don't remove braces - keep the original Caddy syntax
					if (key && value) {
						customHeadersUp[key] = value;
						signale.debug(`Found custom header_up: ${key} = ${value}`);
					}
				}
				
				// Extract header_down directives
				const headerDownRegex = /^\s*header_down\s+([^\s{]+)\s+(.+)$/gm;
				let headerDownMatch;
				while ((headerDownMatch = headerDownRegex.exec(blockContent)) !== null) {
					const key = headerDownMatch[1].trim();
					let value = headerDownMatch[2].trim();
					// Keep Caddy placeholders - preserve them as-is
					// Don't remove braces - keep the original Caddy syntax
					if (key && value) {
						customHeadersDown[key] = value;
						signale.debug(`Found custom header_down: ${key} = ${value}`);
					}
				}
				
				if (Object.keys(customHeadersUp).length > 0) {
					signale.info(`Imported ${Object.keys(customHeadersUp).length} custom header_up directives`);
				}
				if (Object.keys(customHeadersDown).length > 0) {
					signale.info(`Imported ${Object.keys(customHeadersDown).length} custom header_down directives`);
				}
				
				// Build advanced config for snippets/imports
				let advancedConfig = '';
				if (imports.length > 0) {
					advancedConfig = imports.map(imp => `import ${imp}`).join('\n');
				}
				
				hosts.push({
					domain_names: JSON.stringify(domains),
					forward_host: forwardHost,
					forward_port: forwardPort,
					forward_scheme: forwardScheme,
					ssl_enabled: true,
					websockets_enabled: websocketsEnabled,
					tls_insecure_skip_verify: tlsInsecure,
					custom_headers_up: Object.keys(customHeadersUp).length > 0 ? JSON.stringify(customHeadersUp) : null,
					custom_headers_down: Object.keys(customHeadersDown).length > 0 ? JSON.stringify(customHeadersDown) : null,
					advanced_config: advancedConfig || null,
					enabled: true,
				});
			} catch (err) {
				warnings.push(`Error parsing proxy host ${domains.join(', ')}: ${err.message} - skipping`);
			}
			
			i = j;
		}
		
		return { hosts, warnings };
	}

	/**
	 * Parse redirections from Caddyfile
	 * @param {string} content - Caddyfile content
	 * @returns {{redirections: Array, warnings: Array}} Array of redirection host objects and warnings
	 */
	parseRedirections(content) {
		const redirections = [];
		const warnings = [];
		
		// Similar approach to parseProxyHosts - find domain blocks with redir
		const lines = content.split('\n');
		let i = 0;
		
		while (i < lines.length) {
			const line = lines[i].trim();
			
			if (!line || line.startsWith('#') || line.startsWith('(') || line.startsWith('{') || line.startsWith('}')) {
				i++;
				continue;
			}
			
			const domainMatch = line.match(/^([a-zA-Z0-9._:-]+(?:\s+[a-zA-Z0-9._:-]+)*)\s*\{/);
			if (!domainMatch) {
				i++;
				continue;
			}
			
			const domains = domainMatch[1].trim().split(/\s+/).filter(d => d);
			
			if (domains[0].startsWith('(') || domains[0] === ':80' || domains[0].startsWith(':')) {
				i++;
				continue;
			}
			
			// Find matching closing brace
			let braceCount = 1;
			let blockContent = '';
			let j = i + 1;
			
			while (j < lines.length && braceCount > 0) {
				const blockLine = lines[j];
				blockContent += blockLine + '\n';
				
				for (const char of blockLine) {
					if (char === '{') braceCount++;
					if (char === '}') braceCount--;
					if (braceCount === 0) break;
				}
				j++;
			}
			
			// Check if this block contains redir
			if (!blockContent.includes('redir')) {
				i = j;
				continue;
			}
			
			try {
				// Extract redir directive
				const redirMatch = blockContent.match(/redir\s+([^\s]+(?:\{uri\})?)\s+(\d+)/);
				if (!redirMatch) {
					warnings.push(`Could not parse redir directive for ${domains.join(', ')} - skipping`);
					i = j;
					continue;
				}
				
				const redirectTo = redirMatch[1].replace('{uri}', '').trim();
				const redirectType = parseInt(redirMatch[2]) || 301;
				const preservePath = redirMatch[1].includes('{uri}');
				
				if (!redirectTo) {
					warnings.push(`Invalid redirect target for ${domains.join(', ')} - skipping`);
					i = j;
					continue;
				}
				
				redirections.push({
					domain_names: JSON.stringify(domains),
					redirect_to: redirectTo,
					redirect_type: redirectType,
					preserve_path: preservePath,
					enabled: true,
				});
			} catch (err) {
				warnings.push(`Error parsing redirection ${domains.join(', ')}: ${err.message} - skipping`);
			}
			
			i = j;
		}
		
		return { redirections, warnings };
	}

	/**
	 * Parse Layer 4 forwards from Caddyfile
	 * @param {string} content - Caddyfile content
	 * @returns {{forwards: Array, warnings: Array}} Array of Layer 4 forward objects and warnings
	 */
	parseLayer4Forwards(content) {
		const forwards = [];
		const warnings = [];
		
		// Match layer4 block - it's in the global options block
		// Look for layer4 { ... } inside the global { } block
		const globalBlockMatch = content.match(/^\{\s*([\s\S]*?)\s*\}/m);
		if (!globalBlockMatch) {
			return { forwards, warnings };
		}
		
		const globalContent = globalBlockMatch[1];
		const layer4Regex = /layer4\s*\{([^}]+)\}/s;
		const layer4Match = globalContent.match(layer4Regex);
		if (!layer4Match) {
			return { forwards, warnings };
		}
		
		const layer4Content = layer4Match[1];
		
		// Match port blocks: :25 { route { proxy { upstream ... } } }
		// More robust pattern that handles nested braces
		const portRegex = /:(\d+)\s*\{([^}]*route[^}]*)\}/g;
		let match;
		
		while ((match = portRegex.exec(layer4Content)) !== null) {
			try {
				const listenPort = parseInt(match[1]);
				const portBlock = match[2];
				
				if (!listenPort || listenPort < 1 || listenPort > 65535) {
					warnings.push(`Invalid port number: ${match[1]} - skipping`);
					continue;
				}
				
				// Extract upstream from the port block
				const upstreamMatch = portBlock.match(/upstream\s+([^\s}]+)/);
				if (!upstreamMatch) {
					warnings.push(`Could not find upstream for port ${listenPort} - skipping`);
					continue;
				}
				
				const upstream = upstreamMatch[1].trim();
				const parts = upstream.split(':');
				
				if (parts.length < 2) {
					warnings.push(`Invalid upstream format for port ${listenPort}: ${upstream} - skipping`);
					continue;
				}
				
				const upstreamHost = parts[0];
				const upstreamPort = parseInt(parts[1]);
				
				if (!upstreamHost || !upstreamPort || upstreamPort < 1 || upstreamPort > 65535) {
					warnings.push(`Invalid upstream for port ${listenPort}: ${upstream} - skipping`);
					continue;
				}
				
				// Determine protocol (default TCP, could be UDP if specified)
				const protocol = portBlock.includes('protocol udp') ? 'udp' : 'tcp';
				
				// Try to extract name from comments
				let name = `Port ${listenPort}`;
				const commentMatch = portBlock.match(/#\s*([^\n]+)/);
				if (commentMatch) {
					name = commentMatch[1].trim();
				}
				
				forwards.push({
					name: name,
					description: `Layer 4 forward for port ${listenPort}`,
					listen_port: listenPort,
					protocol: protocol,
					upstream_host: upstreamHost,
					upstream_port: upstreamPort,
					enabled: true,
				});
			} catch (err) {
				warnings.push(`Error parsing Layer 4 forward for port ${match[1]}: ${err.message} - skipping`);
			}
		}
		
		return { forwards, warnings };
	}

	/**
	 * Parse logging configuration from Caddyfile
	 * @param {string} content - Caddyfile content
	 * @returns {Object|null} Logging settings object or null if not found
	 */
	parseLogging(content) {
		// Look for log { ... } block in global options
		const logBlockRegex = /log\s*\{([^}]*)\}/s;
		const match = content.match(logBlockRegex);
		
		if (!match) {
			return null;
		}
		
		const logContent = match[1];
		const settings = {
			enabled: true,
			output: 'stdout',
			format: 'console',
			level: 'INFO',
			include_timestamp: true,
		};
		
		// Parse output
		const outputMatch = logContent.match(/output\s+(file|stdout|stderr)(?:\s+([^\s\n]+))?/);
		if (outputMatch) {
			settings.output = outputMatch[1];
			if (outputMatch[1] === 'file' && outputMatch[2]) {
				// Clean up the file path - remove any trailing braces or whitespace
				settings.file_path = outputMatch[2].trim().replace(/[{}]+/g, '').trim();
			}
		}
		
		// Parse roll_size (supports formats like "1000mb", "1000MB", "1000 mb", etc.)
		const rollSizeMatch = logContent.match(/roll_size\s+(\d+)\s*(mb|MB|gb|GB)?/i);
		if (rollSizeMatch) {
			const size = rollSizeMatch[1];
			const unit = rollSizeMatch[2] ? rollSizeMatch[2].toLowerCase() : 'mb';
			settings.file_roll_size = `${size}${unit}`;
		}
		
		// Parse roll_keep
		const rollKeepMatch = logContent.match(/roll_keep\s+(\d+)/i);
		if (rollKeepMatch) {
			settings.file_roll_keep = parseInt(rollKeepMatch[1]);
		}
		
		// Parse roll_keep_for (e.g., "168h", "7d", "24h")
		const rollKeepForMatch = logContent.match(/roll_keep_for\s+(\d+[hdms]?)/i);
		if (rollKeepForMatch) {
			settings.file_roll_keep_for = rollKeepForMatch[1];
		}
		
		// Parse format
		const formatMatch = logContent.match(/format\s+(console|json|jsonl)/i);
		if (formatMatch) {
			settings.format = formatMatch[1].toLowerCase();
		}
		
		// Parse level
		const levelMatch = logContent.match(/level\s+(DEBUG|INFO|WARN|ERROR)/i);
		if (levelMatch) {
			settings.level = levelMatch[1].toUpperCase();
		}
		
		return settings;
	}
}

export default CaddyfileImporter;

