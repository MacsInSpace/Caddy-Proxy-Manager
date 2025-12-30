export function up(knex) {
	return knex.schema.createTable('logging_settings', (table) => {
		table.increments('id').primary();
		table.boolean('enabled').defaultTo(true);
		table.string('output').defaultTo('stdout'); // stdout, stderr, file path
		table.string('format').defaultTo('console'); // console, json, jsonl
		table.string('level').defaultTo('INFO'); // DEBUG, INFO, WARN, ERROR
		table.boolean('include_timestamp').defaultTo(true);
		table.text('file_path').nullable(); // For file output
		table.string('file_roll_size').nullable(); // Max size before rotation (e.g., "1000mb")
		table.integer('file_roll_keep').nullable(); // Number of rotated files to keep
		table.string('file_roll_keep_for').nullable(); // How long to keep rotated files (e.g., "168h")
		table.timestamps(true, true);
	});
}

export function down(knex) {
	return knex.schema.dropTableIfExists('logging_settings');
}

