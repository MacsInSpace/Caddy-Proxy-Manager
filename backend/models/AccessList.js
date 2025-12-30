import { Model } from 'objection';

export default class AccessList extends Model {
	static tableName = 'access_lists';

	static jsonSchema = {
		type: 'object',
		required: ['name'],
		properties: {
			id: { type: 'integer' },
			name: { type: 'string' },
			clients: { type: ['string', 'null'] }, // JSON array of IPs/ranges
			auth: { type: ['string', 'null'] }, // JSON for basic auth
			created_at: { type: 'string', format: 'date-time' },
			updated_at: { type: 'string', format: 'date-time' },
		},
	};

	// Relation mappings removed for now - can be added later if needed
	// static relationMappings = { ... };

	// Parse JSON fields
	$parseJson(json, opt) {
		json = super.$parseJson(json, opt);
		if (json.clients && typeof json.clients === 'string') {
			try {
				json.clients = JSON.parse(json.clients);
			} catch (e) {
				json.clients = [];
			}
		}
		if (json.auth && typeof json.auth === 'string') {
			try {
				json.auth = JSON.parse(json.auth);
			} catch (e) {
				json.auth = null;
			}
		}
		return json;
	}

	// Stringify JSON fields before saving
	$formatJson(json) {
		json = super.$formatJson(json);
		if (Array.isArray(json.clients)) {
			json.clients = JSON.stringify(json.clients);
		}
		if (typeof json.auth === 'object' && json.auth !== null) {
			json.auth = JSON.stringify(json.auth);
		}
		return json;
	}

	// Get clients as array
	getClientsArray() {
		if (Array.isArray(this.clients)) {
			return this.clients;
		}
		try {
			return JSON.parse(this.clients || '[]');
		} catch (e) {
			return [];
		}
	}

	// Get auth as object
	getAuthObject() {
		if (typeof this.auth === 'object') {
			return this.auth;
		}
		try {
			return JSON.parse(this.auth || '{}');
		} catch (e) {
			return {};
		}
	}
}

