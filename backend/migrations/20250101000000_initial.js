export function up(knex) {
	return knex.schema
		.createTable('users', (table) => {
			table.increments('id').primary();
			table.string('email').unique().notNullable();
			table.string('password').notNullable();
			table.string('name');
			table.boolean('is_disabled').defaultTo(false);
			table.timestamps(true, true);
		})
		.createTable('access_lists', (table) => {
			table.increments('id').primary();
			table.string('name').notNullable();
			table.text('clients'); // JSON array of IPs/ranges
			table.text('auth'); // JSON for basic auth
			table.timestamps(true, true);
		})
		.createTable('proxy_hosts', (table) => {
			table.increments('id').primary();
			table.text('domain_names').notNullable(); // JSON array
			table.string('forward_host').notNullable();
			table.integer('forward_port').notNullable();
			table.string('forward_scheme').defaultTo('http');
			table.boolean('ssl_enabled').defaultTo(true);
			table.integer('access_list_id').references('id').inTable('access_lists').onDelete('SET NULL');
			
			// WebSocket support
			table.boolean('websockets_enabled').defaultTo(true);
			
			// Load balancing
			table.string('load_balancing_policy').defaultTo('round_robin'); // round_robin, least_conn, ip_hash, etc.
			table.text('upstreams'); // JSON array for multiple upstreams
			
			// Health checks
			table.string('health_check_path');
			table.integer('health_check_interval'); // milliseconds
			table.integer('health_check_timeout'); // milliseconds
			
			// Timeouts
			table.integer('timeout_dial'); // milliseconds
			table.integer('timeout_read'); // milliseconds
			table.integer('timeout_write'); // milliseconds
			
			// Headers
			table.text('custom_headers_up'); // JSON object
			table.text('custom_headers_down'); // JSON object
			
			// TLS options
			table.boolean('tls_insecure_skip_verify').defaultTo(false);
			table.text('client_certificate_path');
			
			// Advanced
			table.text('advanced_config'); // Custom Caddy config
			table.boolean('enabled').defaultTo(true);
			table.timestamps(true, true);
		})
		.createTable('redirection_hosts', (table) => {
			table.increments('id').primary();
			table.text('domain_names').notNullable(); // JSON array
			table.string('redirect_to').notNullable();
			table.integer('redirect_type').defaultTo(301); // 301, 302, etc.
			table.boolean('preserve_path').defaultTo(true);
			table.boolean('enabled').defaultTo(true);
			table.timestamps(true, true);
		})
		;
}

export function down(knex) {
	return knex.schema
		.dropTableIfExists('proxy_hosts')
		.dropTableIfExists('redirection_hosts')
		.dropTableIfExists('access_lists')
		.dropTableIfExists('users');
}

