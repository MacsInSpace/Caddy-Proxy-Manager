import dotenv from 'dotenv';
dotenv.config();

const config = {
	development: {
		client: process.env.DB_CLIENT || 'sqlite3',
		connection:
			process.env.DB_CLIENT === 'postgres'
				? {
						host: process.env.DB_HOST || 'localhost',
						port: process.env.DB_PORT || 5432,
						user: process.env.DB_USER || 'caddy',
						password: process.env.DB_PASSWORD || 'password',
						database: process.env.DB_DATABASE || 'caddy_proxy_manager',
					}
				: process.env.DB_CLIENT === 'mysql2'
					? {
							host: process.env.DB_HOST || 'localhost',
							port: process.env.DB_PORT || 3306,
							user: process.env.DB_USER || 'caddy',
							password: process.env.DB_PASSWORD || 'password',
							database: process.env.DB_DATABASE || 'caddy_proxy_manager',
						}
					: {
							filename: process.env.DB_FILENAME || './data/caddy-proxy-manager.sqlite',
						},
		migrations: {
			directory: './migrations',
			tableName: 'knex_migrations',
		},
		useNullAsDefault: process.env.DB_CLIENT === 'sqlite3',
	},
	production: {
		client: process.env.DB_CLIENT || 'sqlite3',
		connection:
			process.env.DB_CLIENT === 'postgres'
				? {
						host: process.env.DB_HOST || 'localhost',
						port: process.env.DB_PORT || 5432,
						user: process.env.DB_USER || 'caddy',
						password: process.env.DB_PASSWORD || 'password',
						database: process.env.DB_DATABASE || 'caddy_proxy_manager',
					}
				: process.env.DB_CLIENT === 'mysql2'
					? {
							host: process.env.DB_HOST || 'localhost',
							port: process.env.DB_PORT || 3306,
							user: process.env.DB_USER || 'caddy',
							password: process.env.DB_PASSWORD || 'password',
							database: process.env.DB_DATABASE || 'caddy_proxy_manager',
						}
					: {
							filename: process.env.DB_FILENAME || './data/caddy-proxy-manager.sqlite',
						},
		migrations: {
			directory: './migrations',
			tableName: 'knex_migrations',
		},
		useNullAsDefault: process.env.DB_CLIENT === 'sqlite3',
	},
};

export default config;

