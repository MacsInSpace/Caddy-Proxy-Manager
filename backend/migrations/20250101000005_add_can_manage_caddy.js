export function up(knex) {
	return knex.schema.alterTable('users', (table) => {
		// Allow user to log into Caddy Proxy Manager
		// Default: false (users created for basic auth only cannot log in by default)
		table.boolean('can_manage_caddy').defaultTo(false);
	}).then(() => {
		// Update existing admin user (admin@localhost) to have can_manage_caddy = true
		return knex('users')
			.where('email', 'admin@localhost')
			.update({ can_manage_caddy: true });
	});
}

export function down(knex) {
	return knex.schema.alterTable('users', (table) => {
		table.dropColumn('can_manage_caddy');
	});
}

