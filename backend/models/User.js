import { Model } from 'objection';
import bcrypt from 'bcrypt';

export default class User extends Model {
	static tableName = 'users';

	static jsonSchema = {
		type: 'object',
		required: ['email', 'password'],
		properties: {
			id: { type: 'integer' },
			email: { type: 'string', minLength: 1 },
			password: { type: 'string', minLength: 1 },
			name: { type: 'string' },
			is_disabled: { type: 'boolean' },
			can_manage_caddy: { type: 'boolean' },
			created_at: { type: 'string', format: 'date-time' },
			updated_at: { type: 'string', format: 'date-time' },
		},
	};

	// Hash password before saving
	async $beforeInsert(queryContext) {
		await super.$beforeInsert(queryContext);
		if (this.password) {
			this.password = await bcrypt.hash(this.password, 10);
		}
	}

	async $beforeUpdate(queryContext) {
		await super.$beforeUpdate(queryContext);
		// Only hash password if it's being changed and is not already hashed
		if (this.password && this.isChanged('password')) {
			// Check if password is already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
			if (!this.password.startsWith('$2')) {
				this.password = await bcrypt.hash(this.password, 10);
			}
		}
	}

	// Verify password
	async verifyPassword(plainPassword) {
		return bcrypt.compare(plainPassword, this.password);
	}

	// Remove password from JSON output
	$formatJson(json) {
		json = super.$formatJson(json);
		delete json.password;
		return json;
	}
}

