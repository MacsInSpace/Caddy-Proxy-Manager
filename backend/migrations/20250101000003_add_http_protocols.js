export function up(knex) {
	return knex.schema.alterTable('proxy_hosts', (table) => {
		// HTTP protocol version support (h1, h2, h3)
		// Default: h1=true, h2=true, h3=false (standard setup)
		table.boolean('http_h1_enabled').defaultTo(true);
		table.boolean('http_h2_enabled').defaultTo(true);
		table.boolean('http_h3_enabled').defaultTo(false);
	});
}

export function down(knex) {
	return knex.schema.alterTable('proxy_hosts', (table) => {
		table.dropColumn('http_h1_enabled');
		table.dropColumn('http_h2_enabled');
		table.dropColumn('http_h3_enabled');
	});
}

