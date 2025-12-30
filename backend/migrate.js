import db from './db.js';

db.migrate()
	.then(() => {
		console.log('Migrations completed successfully');
		process.exit(0);
	})
	.catch((err) => {
		console.error('Migration failed:', err);
		process.exit(1);
	});

