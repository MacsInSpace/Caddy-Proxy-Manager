import dotenv from 'dotenv';
import db from './db.js';
import ProxyHost from './models/ProxyHost.js';

dotenv.config();

async function cleanupImports() {
	try {
		await db.migrate();
		
		// Get all proxy hosts with advanced_config
		const hosts = await ProxyHost.query().whereNotNull('advanced_config');
		
		let updated = 0;
		for (const host of hosts) {
			if (!host.advanced_config) continue;
			
			let advancedConfig = host.advanced_config;
			const original = advancedConfig;
			
			// Remove import statements for non-existent files
			advancedConfig = advancedConfig.replace(/^\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
			advancedConfig = advancedConfig.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*\n/gmi, '');
			advancedConfig = advancedConfig.replace(/\s*import\s+(noh3|h3|auth_external)\s*;?\s*$/gmi, '');
			advancedConfig = advancedConfig.replace(/\n\n\n+/g, '\n\n').trim();
			
			if (advancedConfig !== original) {
				await ProxyHost.query().patchAndFetchById(host.id, { advanced_config: advancedConfig || null });
				updated++;
				console.log(`Cleaned up imports for host ${host.id} (${host.getDomainNamesArray().join(', ')})`);
			}
		}
		
		console.log(`\n✅ Cleaned up import statements in ${updated} proxy host(s)`);
		process.exit(0);
	} catch (err) {
		console.error('Error:', err);
		process.exit(1);
	}
}

cleanupImports();

