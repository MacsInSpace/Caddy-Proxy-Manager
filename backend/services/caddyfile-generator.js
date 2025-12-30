import fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';
import signale from 'signale';
import User from '../models/User.js';
import LoggingSettings from '../models/LoggingSettings.js';

const execAsync = promisify(exec);

class CaddyfileGenerator {
	constructor(caddyfilePath = '/etc/caddy/Caddyfile') {
		this.caddyfilePath = caddyfilePath;
	}

	/**
	 * Generate Caddyfile from database records
	 * @param {Array} proxyHosts - Array of proxy host objects
	 * @param {Array} redirectionHosts - Array of redirection host objects
	 * @param {Array} layer4Forwards - Array of Layer 4 forward objects (TCP/UDP port forwarding)
	 * @returns {string} Generated Caddyfile content
	 */
	async generate(proxyHosts = [], redirectionHosts = [], layer4Forwards = []) {
		let caddyfile = '';

		// Read existing Caddyfile to preserve frontend/API configuration
		let existingConfig = '';
		try {
			existingConfig = await fs.readFile(this.caddyfilePath, 'utf8');
		} catch (err) {
			// File doesn't exist, that's okay
		}

		// Extract the global options block and frontend/API section
		// We need to preserve the global block (with layer4 if it exists) and frontend/API config
		// The global block should be just the { ... } part, not including the :80 block
		
		// First, try to find where the global block actually ends
		// The global block starts with { at the beginning of the file
		// We need to find the matching closing brace that closes the global block
		// This is tricky because there may be nested blocks (like log { ... })
		let globalBlockEnd = -1;
		let braceCount = 0;
		let inGlobalBlock = false;
		let foundGlobalStart = false;
		
		// Find the opening brace of the global block (should be at the start)
		for (let i = 0; i < existingConfig.length; i++) {
			if (existingConfig[i] === '{' && !foundGlobalStart) {
				// Check if this is the start of the global block (at beginning or after whitespace/newline)
				if (i === 0 || existingConfig.substring(0, i).trim() === '') {
					foundGlobalStart = true;
					inGlobalBlock = true;
					braceCount = 1;
					continue;
				}
			}
			
			if (foundGlobalStart) {
				if (existingConfig[i] === '{') {
					braceCount++;
				} else if (existingConfig[i] === '}') {
					braceCount--;
					if (braceCount === 0) {
						// Found the end of the global block
						// Skip past any whitespace/newlines to find the actual end
						let endPos = i + 1;
						while (endPos < existingConfig.length && (existingConfig[endPos] === ' ' || existingConfig[endPos] === '\t' || existingConfig[endPos] === '\n')) {
							endPos++;
						}
						globalBlockEnd = endPos;
						break;
					}
				}
			}
		}
		
		let globalBlock = '';
		let frontendSection = '';
		
		if (globalBlockEnd > 0) {
			// Extract global block - ensure it doesn't include :80 block
			globalBlock = existingConfig.substring(0, globalBlockEnd);
			// Check if the extracted block properly closes the global block
			// Count braces to see if we have the closing brace for the global block
			let globalBraceCount = 0;
			for (const char of globalBlock) {
				if (char === '{') globalBraceCount++;
				if (char === '}') globalBraceCount--;
			}
			// If braces don't match (more opens than closes), the global block is incomplete
			// This happens when the existing Caddyfile is malformed
			if (globalBraceCount > 0) {
				// Add the missing closing brace(s) for the global block
				globalBlock += '\n}';
			}
			// Remove any :80 block that might have been incorrectly included
			if (globalBlock.includes(':80')) {
				// Find where :80 starts and cut the global block before it
				const colon80Index = globalBlock.indexOf(':80');
				if (colon80Index > 0) {
					// Find the last closing brace before :80
					const beforeColon80 = globalBlock.substring(0, colon80Index);
					const lastBrace = beforeColon80.lastIndexOf('}');
					if (lastBrace > 0) {
						globalBlock = beforeColon80.substring(0, lastBrace + 1);
					}
				}
			}
			// Remove import statements for non-existent files
			globalBlock = globalBlock.replace(/^\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
			globalBlock = globalBlock.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*\n/gmi, '\n');
			globalBlock = globalBlock.replace(/\n\n\n+/g, '\n\n');
			// Find the last closing brace that closes the global block
			// The global block structure is: { log { ... } } - the outer } should be unindented
			const lines = globalBlock.split('\n');
			// Count braces to find the matching closing brace for the global block
			// The global block starts with { at the beginning
			let braceCount = 0;
			let globalBlockEndLine = -1;
			for (let i = 0; i < lines.length; i++) {
				const line = lines[i];
				for (let j = 0; j < line.length; j++) {
					if (line[j] === '{') {
						if (i === 0 && j === 0) {
							braceCount = 1; // Start of global block
						} else {
							braceCount++;
						}
					} else if (line[j] === '}') {
						braceCount--;
						if (braceCount === 0) {
							// Found the closing brace of the global block
							globalBlockEndLine = i;
							break;
						}
					}
				}
				if (globalBlockEndLine >= 0) break;
			}
			if (globalBlockEndLine >= 0) {
				globalBlock = lines.slice(0, globalBlockEndLine + 1).join('\n');
			}
			// Verify the global block is properly closed by checking brace count
			let openBraces = 0;
			let closeBraces = 0;
			for (const char of globalBlock) {
				if (char === '{') openBraces++;
				if (char === '}') closeBraces++;
			}
			// If braces don't match, add the missing closing brace(s)
			if (openBraces > closeBraces) {
				// Add missing closing braces - ensure they're unindented
				for (let i = 0; i < openBraces - closeBraces; i++) {
					globalBlock += '\n}';
				}
			}
			// Ensure the last line is just '}' (unindented) - this closes the global block
			const finalLines = globalBlock.split('\n');
			if (finalLines.length > 0) {
				const lastLineIndex = finalLines.length - 1;
				const lastLine = finalLines[lastLineIndex];
				if (lastLine.trim() === '}') {
					// Replace with unindented }
					finalLines[lastLineIndex] = '}';
					globalBlock = finalLines.join('\n');
				} else if (openBraces > closeBraces) {
					// Still missing closing brace, add it
					globalBlock += '\n}';
				}
			}
			globalBlock += '\n\n';
			
			// Extract frontend section from after the global block
			const afterGlobal = existingConfig.substring(globalBlockEnd);
			// Find the :80 block by counting braces (not using simple regex)
			const commentIndex = afterGlobal.indexOf('# Serve Caddy Proxy Manager');
			if (commentIndex >= 0) {
				const afterComment = afterGlobal.substring(commentIndex);
				const colon80Index = afterComment.indexOf(':80');
				if (colon80Index >= 0) {
					const blockStart = afterComment.indexOf('{', colon80Index);
					if (blockStart >= 0) {
						// Count braces to find the matching closing brace
						let braceCount = 1;
						let blockEnd = blockStart + 1;
						for (let i = blockStart + 1; i < afterComment.length && braceCount > 0; i++) {
							if (afterComment[i] === '{') braceCount++;
							if (afterComment[i] === '}') braceCount--;
							if (braceCount === 0) {
								blockEnd = i + 1;
								break;
							}
						}
						if (braceCount === 0) {
							frontendSection = afterComment.substring(0, blockEnd);
							// Remove leading indentation - find the minimum indentation and remove it
							// This ensures :80 is at root level, not inside global block
							const lines = frontendSection.split('\n');
							let minIndent = Infinity;
							// Find minimum indentation of non-comment, non-empty lines
							for (const line of lines) {
								const trimmed = line.trim();
								if (trimmed && !trimmed.startsWith('#')) {
									const indent = line.match(/^(\s*)/)?.[1].length || 0;
									if (indent < minIndent) {
										minIndent = indent;
									}
								}
							}
							// Remove the minimum indentation from all lines (preserve comments and empty lines)
							if (minIndent > 0 && minIndent < Infinity) {
								const dedentedLines = lines.map(line => {
									const trimmed = line.trim();
									// Don't dedent comments or empty lines
									if (trimmed && !trimmed.startsWith('#')) {
										return line.substring(minIndent);
									}
									return line;
								});
								frontendSection = dedentedLines.join('\n');
							}
							// Ensure it ends with proper newlines
							if (!frontendSection.endsWith('\n\n')) {
								frontendSection = frontendSection.trim() + '\n\n';
							}
						}
					}
				}
			}
		} else {
			// Fallback: try regex matching
			const globalBlockMatch = existingConfig.match(/^\{[\s\S]*?\}\n\n/);
			if (globalBlockMatch) {
				globalBlock = globalBlockMatch[0];
				// Check if :80 is incorrectly inside the global block
				if (globalBlock.includes(':80 {')) {
					// Split at :80 and take only the part before it
					const parts = globalBlock.split(/:80 \{/);
					if (parts[0]) {
						// Find the last closing brace in the part before :80
						const lastBrace = parts[0].lastIndexOf('}');
						if (lastBrace > 0) {
							globalBlock = parts[0].substring(0, lastBrace + 1) + '\n\n';
						}
					}
				}
				globalBlock = globalBlock.replace(/^\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
				globalBlock = globalBlock.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*\n/gmi, '\n');
				globalBlock = globalBlock.replace(/\n\n\n+/g, '\n\n');
			} else {
				// Default global options
				globalBlock = '{\n    auto_https off\n}\n\n';
			}
			
			// Try to find frontend section using brace counting
			const commentIndex = existingConfig.indexOf('# Serve Caddy Proxy Manager');
			if (commentIndex >= 0) {
				const afterComment = existingConfig.substring(commentIndex);
				const colon80Index = afterComment.indexOf(':80');
				if (colon80Index >= 0) {
					const blockStart = afterComment.indexOf('{', colon80Index);
					if (blockStart >= 0) {
						// Count braces to find the matching closing brace
						let braceCount = 1;
						let blockEnd = blockStart + 1;
						for (let i = blockStart + 1; i < afterComment.length && braceCount > 0; i++) {
							if (afterComment[i] === '{') braceCount++;
							if (afterComment[i] === '}') braceCount--;
							if (braceCount === 0) {
								blockEnd = i + 1;
								break;
							}
						}
						if (braceCount === 0) {
							frontendSection = afterComment.substring(0, blockEnd);
							// Remove leading indentation
							const lines = frontendSection.split('\n');
							let minIndent = Infinity;
							for (const line of lines) {
								const trimmed = line.trim();
								if (trimmed && !trimmed.startsWith('#')) {
									const indent = line.match(/^(\s*)/)?.[1].length || 0;
									if (indent < minIndent) {
										minIndent = indent;
									}
								}
							}
							if (minIndent > 0 && minIndent < Infinity) {
								const dedentedLines = lines.map(line => {
									const trimmed = line.trim();
									if (trimmed && !trimmed.startsWith('#')) {
										return line.substring(minIndent);
									}
									return line;
								});
								frontendSection = dedentedLines.join('\n');
							}
							if (!frontendSection.endsWith('\n\n')) {
								frontendSection = frontendSection.trim() + '\n\n';
							}
						}
					}
				}
			}
		}
		
		caddyfile = globalBlock;

		// Add logging configuration to global block
		try {
			const loggingSettings = await LoggingSettings.getSettings();
			if (loggingSettings && loggingSettings.enabled) {
				// Remove existing log block if present
				caddyfile = caddyfile.replace(/\s*log\s*\{[^}]*\}/g, '');
				
				// Build log configuration
				let logConfig = '    log {\n';
				
				// Output
				if (loggingSettings.output === 'file' && loggingSettings.file_path) {
					logConfig += `        output file ${loggingSettings.file_path}\n`;
					if (loggingSettings.file_roll_size) {
						// Support both "1000mb" format and numeric (legacy)
						const rollSize = typeof loggingSettings.file_roll_size === 'number' 
							? `${loggingSettings.file_roll_size}mb`
							: loggingSettings.file_roll_size;
						logConfig += `        roll_size ${rollSize}\n`;
					}
					if (loggingSettings.file_roll_keep) {
						logConfig += `        roll_keep ${loggingSettings.file_roll_keep}\n`;
					}
					if (loggingSettings.file_roll_keep_for) {
						logConfig += `        roll_keep_for ${loggingSettings.file_roll_keep_for}\n`;
					}
				} else if (loggingSettings.output === 'stderr') {
					logConfig += '        output stderr\n';
				} else {
					logConfig += '        output stdout\n';
				}
				
				// Format
				if (loggingSettings.format === 'json') {
					logConfig += '        format json\n';
				} else if (loggingSettings.format === 'jsonl') {
					logConfig += '        format jsonl\n';
				} else {
					logConfig += '        format console\n';
				}
				
				// Level
				if (loggingSettings.level) {
					logConfig += `        level ${loggingSettings.level.toLowerCase()}\n`;
				}
				
				logConfig += '    }\n';
				
				// Insert log block before closing brace of global block
				caddyfile = caddyfile.replace(/\n\s*\}\s*$/, '\n' + logConfig + '}\n');
			}
		} catch (error) {
			signale.warn('Failed to add logging configuration:', error);
		}

		// Generate Layer 4 (TCP/UDP) port forwarding block
		// Note: Layer 4 forwarding must be in the global options block
		if (layer4Forwards && layer4Forwards.length > 0) {
			const enabledForwards = layer4Forwards.filter(f => f.enabled);
			if (enabledForwards.length > 0) {
				// Check if layer4 block already exists in global options
				if (!caddyfile.includes('layer4 {')) {
					// Insert layer4 block before closing brace of global options
					caddyfile = caddyfile.replace(/\}\n\n$/, '    layer4 {\n');
					
					for (const forward of enabledForwards) {
						caddyfile += `        # ${forward.name || `Port ${forward.listen_port}`}\n`;
						if (forward.description) {
							caddyfile += `        # ${forward.description}\n`;
						}
						caddyfile += `        :${forward.listen_port} {\n`;
						caddyfile += '            route {\n';
						caddyfile += '                proxy {\n';
						caddyfile += `                    upstream ${forward.upstream_host}:${forward.upstream_port}\n`;
						caddyfile += '                }\n';
						caddyfile += '            }\n';
						caddyfile += '        }\n\n';
					}
					
					caddyfile += '    }\n';
					caddyfile += '}\n\n';
				}
			}
		}

		// Add frontend/API configuration
		if (frontendSection) {
			// Ensure the comment has # if it's missing
			if (frontendSection.includes('Serve Caddy Proxy Manager') && !frontendSection.includes('# Serve Caddy Proxy Manager')) {
				frontendSection = frontendSection.replace(/Serve Caddy Proxy Manager/, '# Serve Caddy Proxy Manager');
			}
			caddyfile += frontendSection;
		} else {
			caddyfile += '# Serve Caddy Proxy Manager frontend and API\n';
			caddyfile += ':80 {\n';
			caddyfile += '    # API proxy - must come before static files\n';
			caddyfile += '    handle /api/* {\n';
			caddyfile += '        reverse_proxy localhost:3000 {\n';
			caddyfile += '            header_up Host {host}\n';
			caddyfile += '            header_up X-Forwarded-Proto http\n';
			caddyfile += '            header_up X-Forwarded-For {remote_host}\n';
			caddyfile += '            header_up X-Real-IP {remote_host}\n';
			caddyfile += '        }\n';
			caddyfile += '    }\n';
			caddyfile += '    \n';
			caddyfile += '    # Frontend static files\n';
			caddyfile += '    handle {\n';
			caddyfile += '        root * /var/www/caddy-proxy-manager\n';
			caddyfile += '        try_files {path} /index.html\n';
			caddyfile += '        file_server\n';
			caddyfile += '    }\n';
			caddyfile += '}\n\n';
		}

		// Extract manually configured blocks (before auto-generated section)
		// These are blocks that exist in the Caddyfile but aren't managed by the database
		const autoGeneratedMarker = '# Auto-generated proxy hosts will be appended below';
		const manualBlocksMatch = existingConfig.match(new RegExp(`${autoGeneratedMarker}[\\s\\S]*$`));
		let manualBlocks = '';
		if (manualBlocksMatch) {
			// Extract everything after the marker - these are manually added blocks
			const afterMarker = existingConfig.split(autoGeneratedMarker)[1] || '';
			// But we'll regenerate database-managed blocks, so we only preserve blocks
			// that are clearly manually added (have import noh3 or other custom configs)
			// For now, we'll regenerate everything from the database
		}

		// Add marker for auto-generated section
		caddyfile += '# Auto-generated proxy hosts will be appended below\n';
		caddyfile += '# Managed by Caddy Proxy Manager\n\n';

		// Generate proxy host blocks
		for (const host of proxyHosts) {
			if (!host.enabled) continue;

			const domains = host.getDomainNamesArray ? host.getDomainNamesArray() : 
				(Array.isArray(host.domain_names) ? host.domain_names : JSON.parse(host.domain_names || '[]'));

			if (domains.length === 0) continue;

			// Domain block
			caddyfile += `${domains.join(' ')} {\n`;

			// HTTP protocol versions (h1, h2, h3)
			// Generate protocols directive based on settings
			const h1Enabled = host.http_h1_enabled !== false; // Default true
			const h2Enabled = host.http_h2_enabled !== false; // Default true
			const h3Enabled = host.http_h3_enabled === true; // Default false
			
			// Build protocols list
			const protocols = [];
			if (h1Enabled) protocols.push('h1');
			if (h2Enabled) protocols.push('h2');
			if (h3Enabled) protocols.push('h3');
			
			// Always use protocols directive (more explicit and doesn't require snippet files)
			// Default: h1 and h2 enabled, h3 disabled = "protocols h1 h2"
			if (protocols.length > 0) {
				caddyfile += `    protocols ${protocols.join(' ')}\n`;
			}

			// Access list / IP restrictions
			if (host.access_list_id && host.access_list) {
				const accessList = host.access_list;
				const clients = accessList.getClientsArray ? accessList.getClientsArray() : 
					(Array.isArray(accessList.clients) ? accessList.clients : JSON.parse(accessList.clients || '[]'));
				
				if (clients.length > 0) {
					caddyfile += '    @blocked {\n';
					caddyfile += `        not remote_ip ${clients.join(' ')}\n`;
					caddyfile += '    }\n';
					caddyfile += '    respond @blocked 403\n\n';
				}

				// Basic auth from access list (legacy)
				const auth = accessList.getAuthObject ? accessList.getAuthObject() : 
					(typeof accessList.auth === 'object' ? accessList.auth : JSON.parse(accessList.auth || '{}'));
				
				if (auth.users && Object.keys(auth.users).length > 0) {
					caddyfile += '    basicauth {\n';
					for (const [username, passwordHash] of Object.entries(auth.users)) {
						caddyfile += `        ${username} ${passwordHash}\n`;
					}
					caddyfile += '    }\n';
				}
			}

			// Basic auth from selected users
			if (host.basic_auth_user_ids) {
				const userIds = Array.isArray(host.basic_auth_user_ids) 
					? host.basic_auth_user_ids 
					: JSON.parse(host.basic_auth_user_ids || '[]');
				
				if (userIds.length > 0) {
					// Fetch users to get their email and password hash
					// Use raw query to get password hash (normally excluded by $formatJson)
					const users = await User.query()
						.whereIn('id', userIds)
						.where('is_disabled', false);
					
					if (users.length > 0) {
						caddyfile += '    basicauth {\n';
						for (const user of users) {
							// Get raw password hash by querying directly (bypass $formatJson)
							const rawUser = await User.query()
								.findById(user.id)
								.select('email', 'password');
							
							if (rawUser && rawUser.email && rawUser.password) {
								// Use email as username, password hash from database (already bcrypt)
								caddyfile += `        ${rawUser.email} ${rawUser.password}\n`;
							}
						}
						caddyfile += '    }\n';
					}
				}
			}

			// Get upstreams
			const upstreams = host.getUpstreamsArray ? host.getUpstreamsArray() : 
				(Array.isArray(host.upstreams) ? host.upstreams : 
					(host.upstreams ? JSON.parse(host.upstreams) : 
						[`${host.forward_scheme || 'http'}://${host.forward_host}:${host.forward_port}`]));

			// Reverse proxy configuration
			caddyfile += '    reverse_proxy ';
			if (upstreams.length === 1) {
				caddyfile += upstreams[0];
			} else {
				caddyfile += upstreams.join(' ');
			}
			caddyfile += ' {\n';

			// Headers that Caddy handles automatically - we shouldn't add these unless explicitly in custom headers
			// X-Forwarded-For is automatically forwarded by Caddy, so we don't add it by default
			const caddyAutoHeaders = ['X-Forwarded-For'];
			
			// Custom headers up (includes all headers from the Caddyfile)
			const customHeadersUp = host.custom_headers_up ? 
				(typeof host.custom_headers_up === 'string' ? JSON.parse(host.custom_headers_up) : host.custom_headers_up) : 
				{};
			
			// Track which headers we've already added to avoid duplicates
			const addedHeaders = new Set(Object.keys(customHeadersUp));
			
			if (Object.keys(customHeadersUp).length > 0) {
				// Add all custom headers (user may have explicitly added these, so respect their choice)
				for (const [key, value] of Object.entries(customHeadersUp)) {
					caddyfile += `        header_up ${key} ${value}\n`;
				}
			} else {
				// No custom headers - add standard headers that Caddy doesn't handle automatically
				caddyfile += '        header_up Host {host}\n';
				addedHeaders.add('Host');
				caddyfile += '        header_up X-Forwarded-Proto https\n';
				addedHeaders.add('X-Forwarded-Proto');
				// Note: X-Forwarded-For is automatically forwarded by Caddy, so we don't add it
				caddyfile += '        header_up X-Real-IP {remote_host}\n';
				addedHeaders.add('X-Real-IP');
			}

			// Custom headers down
			if (host.custom_headers_down) {
				const headersDown = typeof host.custom_headers_down === 'string' 
					? JSON.parse(host.custom_headers_down) 
					: host.custom_headers_down;
				for (const [key, value] of Object.entries(headersDown)) {
					caddyfile += `        header_down ${key} ${value}\n`;
				}
			}

			// WebSocket support (Caddy automatically handles WebSocket upgrades
			// when Upgrade and Connection headers are present, but we can explicitly forward them)
			// Only add if not already in custom headers
			if (host.websockets_enabled !== false) {
				if (!addedHeaders.has('Upgrade')) {
					caddyfile += '        header_up Upgrade {>Upgrade}\n';
				}
				if (!addedHeaders.has('Connection')) {
					caddyfile += '        header_up Connection {>Connection}\n';
				}
			}

			// TLS insecure skip verify (for self-signed certs)
			// Available for both HTTP and HTTPS upstreams
			if (host.tls_insecure_skip_verify) {
				caddyfile += '        transport http {\n';
				caddyfile += '            tls_insecure_skip_verify\n';
				caddyfile += '        }\n';
			}

			// Load balancing policy
			if (upstreams.length > 1 && host.load_balancing_policy && host.load_balancing_policy !== 'round_robin') {
				caddyfile += `        lb_policy ${host.load_balancing_policy}\n`;
			}

			// Health checks
			if (host.health_check_path) {
				caddyfile += `        health_uri ${host.health_check_path}\n`;
				if (host.health_check_interval) {
					caddyfile += `        health_interval ${host.health_check_interval}ms\n`;
				}
				if (host.health_check_timeout) {
					caddyfile += `        health_timeout ${host.health_check_timeout}ms\n`;
				}
			}

			// Timeouts (convert milliseconds to duration format if needed)
			if (host.timeout_dial) {
				caddyfile += `        dial_timeout ${host.timeout_dial}ms\n`;
			}
			if (host.timeout_read) {
				caddyfile += `        read_timeout ${host.timeout_read}ms\n`;
			}
			if (host.timeout_write) {
				caddyfile += `        write_timeout ${host.timeout_write}ms\n`;
			}

			caddyfile += '    }\n';

			// Advanced custom config
			if (host.advanced_config) {
				// Filter out import statements for non-existent files (noh3, h3, auth_external, etc.)
				// Caddy Proxy Manager handles these features directly
				let advancedConfig = host.advanced_config;
				// Remove import statements on their own lines (with or without leading/trailing whitespace)
				advancedConfig = advancedConfig.replace(/^\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
				// Remove import statements followed by newline
				advancedConfig = advancedConfig.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*\n/gmi, '');
				// Remove import statements at end of string
				advancedConfig = advancedConfig.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
				// Clean up empty lines and trim
				advancedConfig = advancedConfig.replace(/\n\n\n+/g, '\n\n').trim();
				
				if (advancedConfig && advancedConfig.length > 0) {
					caddyfile += '\n    # Advanced configuration\n';
					caddyfile += advancedConfig.split('\n').map(line => '    ' + line).join('\n');
					caddyfile += '\n';
				}
			}

			caddyfile += '}\n\n';
		}

		// Generate redirection host blocks
		for (const host of redirectionHosts) {
			if (!host.enabled) continue;

			const domains = host.getDomainNamesArray ? host.getDomainNamesArray() : 
				(Array.isArray(host.domain_names) ? host.domain_names : JSON.parse(host.domain_names || '[]'));

			if (domains.length === 0) continue;

			caddyfile += `${domains.join(' ')} {\n`;

			// Note: You can add import statements here if you have snippets defined

			// Redirection
			let redirectTo = host.redirect_to;
			// Ensure redirect_to has scheme if not present
			if (!redirectTo.startsWith('http://') && !redirectTo.startsWith('https://')) {
				redirectTo = `https://${redirectTo}`;
			}
			
			if (host.preserve_path !== false) {
				// Preserve the path in redirect
				caddyfile += `    redir ${redirectTo}{uri} ${host.redirect_type || 301}\n`;
			} else {
				caddyfile += `    redir ${redirectTo} ${host.redirect_type || 301}\n`;
			}

			caddyfile += '}\n\n';
		}

		return caddyfile;
	}

	/**
	 * Write Caddyfile to disk
	 * @param {string} content - Caddyfile content
	 * @returns {Promise<void>}
	 */
	async write(content) {
		try {
			// Try to write directly first (in case running as root)
			try {
				await fs.writeFile(this.caddyfilePath, content, 'utf-8');
				signale.success(`Caddyfile written to ${this.caddyfilePath}`);
			} catch (writeErr) {
				// If direct write fails (permission denied), use sudo with temp file
				if (writeErr.code === 'EACCES' || writeErr.code === 'EPERM') {
					// Write to a temp file in /tmp (where www-data has write access)
					const tempPath = `/tmp/caddyfile-${Date.now()}.tmp`;
					await fs.writeFile(tempPath, content, 'utf-8');
					try {
						// Copy temp file to final location with sudo
						await execAsync(`/usr/bin/sudo cp ${tempPath} ${this.caddyfilePath}`);
						// Clean up temp file
						await fs.unlink(tempPath).catch(() => {});
						signale.success(`Caddyfile written to ${this.caddyfilePath} (using sudo)`);
					} catch (cpErr) {
						// Clean up temp file if copy failed
						await fs.unlink(tempPath).catch(() => {});
						throw cpErr;
					}
				} else {
					throw writeErr;
				}
			}
		} catch (err) {
			signale.error(`Failed to write Caddyfile: ${err.message}`);
			throw err;
		}
	}

	/**
	 * Validate Caddyfile syntax
	 * @returns {Promise<{valid: boolean, message: string}>}
	 */
	async validate() {
		try {
			const { stdout, stderr } = await execAsync(
				`caddy validate --config ${this.caddyfilePath}`
			);
			return {
				valid: true,
				message: stdout || 'Caddyfile is valid',
			};
		} catch (err) {
			return {
				valid: false,
				message: err.stderr || err.message || 'Validation failed',
			};
		}
	}

	/**
	 * Generate and write Caddyfile, then validate
	 * @param {Array} proxyHosts
	 * @param {Array} redirectionHosts
	 * @returns {Promise<{success: boolean, valid: boolean, message: string}>}
	 */
	async generateAndWrite(proxyHosts, redirectionHosts, layer4Forwards = []) {
		try {
			const content = await this.generate(proxyHosts, redirectionHosts, layer4Forwards);
			await this.write(content);
			const validation = await this.validate();

			return {
				success: true,
				valid: validation.valid,
				message: validation.message,
			};
		} catch (err) {
			return {
				success: false,
				valid: false,
				message: err.message,
			};
		}
	}
}

export default CaddyfileGenerator;

