export function up(knex) {
	return knex.schema.alterTable('logging_settings', (table) => {
		table.string('file_roll_keep_for').nullable(); // How long to keep rotated files (e.g., "168h")
		// Also change file_roll_size from integer to string to support "1000mb" format
		// SQLite doesn't support ALTER COLUMN, so we'll handle this in the model
	});
}

export function down(knex) {
	return knex.schema.alterTable('logging_settings', (table) => {
		table.dropColumn('file_roll_keep_for');
	});
}

