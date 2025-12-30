import dotenv from 'dotenv';
import db from './db.js';
import User from './models/User.js';

dotenv.config();

async function fixAdmin() {
	try {
		// Initialize database connection
		await db.migrate();
		
		// Find admin user
		const admin = await User.query().findOne({ email: 'admin@localhost' });
		
		if (admin) {
			// Update can_manage_caddy to true
			await User.query().patchAndFetchById(admin.id, { can_manage_caddy: true });
			console.log('✅ Updated admin user: can_manage_caddy = true');
			
			// Verify
			const updated = await User.query().findById(admin.id);
			console.log('Verification:', {
				email: updated.email,
				can_manage_caddy: updated.can_manage_caddy,
			});
		} else {
			console.log('❌ Admin user not found');
		}
		
		process.exit(0);
	} catch (err) {
		console.error('Error:', err);
		process.exit(1);
	}
}

fixAdmin();

