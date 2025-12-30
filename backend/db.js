import knex from 'knex';
import { Model } from 'objection';
import config from './knexfile.js';
import signale from 'signale';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const env = process.env.NODE_ENV || 'development';
const knexConfig = config[env];

// Ensure data directory exists for SQLite
if (knexConfig.client === 'sqlite3' && knexConfig.connection.filename) {
	const dbDir = dirname(knexConfig.connection.filename);
	if (!fs.existsSync(dbDir)) {
		fs.mkdirSync(dbDir, { recursive: true });
		signale.info(`Created database directory: ${dbDir}`);
	}
}

const knexInstance = knex(knexConfig);

// Bind Objection models to knex
Model.knex(knexInstance);

const db = {
	knex: knexInstance,
	Model,
	migrate: async () => {
		try {
			signale.info('Running database migrations...');
			await knexInstance.migrate.latest();
			signale.success('Database migrations completed');
			return true;
		} catch (err) {
			signale.error('Migration failed:', err);
			throw err;
		}
	},
	close: async () => {
		await knexInstance.destroy();
	},
};

export default db;

