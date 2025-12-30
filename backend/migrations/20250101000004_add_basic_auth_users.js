export function up(knex) {
	return knex.schema.alterTable('proxy_hosts', (table) => {
		// Basic auth user IDs (JSON array of user IDs for basic auth)
		table.text('basic_auth_user_ids'); // JSON array of user IDs
	});
}

export function down(knex) {
	return knex.schema.alterTable('proxy_hosts', (table) => {
		table.dropColumn('basic_auth_user_ids');
	});
}

