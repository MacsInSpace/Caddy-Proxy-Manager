export function up(knex) {
	return knex.schema.createTable('layer4_forwards', (table) => {
		table.increments('id').primary();
		table.integer('listen_port').notNullable().unique(); // Port to listen on (e.g., 25, 465, 587)
		table.string('upstream_host').notNullable(); // Target host (e.g., 10.0.0.25)
		table.integer('upstream_port').notNullable(); // Target port (e.g., 25)
		table.string('protocol').defaultTo('tcp'); // tcp or udp
		table.string('name').notNullable(); // Friendly name (e.g., "SMTP", "SMTPS")
		table.text('description'); // Optional description
		table.boolean('enabled').defaultTo(true);
		table.timestamps(true, true);
	});
}

export function down(knex) {
	return knex.schema.dropTableIfExists('layer4_forwards');
}

