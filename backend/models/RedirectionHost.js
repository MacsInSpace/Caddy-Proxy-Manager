import { Model } from 'objection';

export default class RedirectionHost extends Model {
	static tableName = 'redirection_hosts';

	static jsonSchema = {
		type: 'object',
		required: ['domain_names', 'redirect_to'],
		properties: {
			id: { type: 'integer' },
			domain_names: { 
				// Accept both string (JSON) and array for validation
				anyOf: [
					{ type: 'string' },
					{ type: 'array', items: { type: 'string' } }
				]
			},
			redirect_to: { type: 'string' },
			redirect_type: { type: 'integer', enum: [301, 302, 307, 308] },
			preserve_path: { type: 'boolean' },
			enabled: { type: 'boolean' },
			created_at: { type: 'string', format: 'date-time' },
			updated_at: { type: 'string', format: 'date-time' },
		},
	};

	// Parse JSON fields
	$parseJson(json, opt) {
		json = super.$parseJson(json, opt);
		if (json.domain_names && typeof json.domain_names === 'string') {
			try {
				json.domain_names = JSON.parse(json.domain_names);
			} catch (e) {
				// Keep as string if invalid JSON
			}
		}
		return json;
	}

	// Stringify JSON fields before saving
	$formatJson(json) {
		json = super.$formatJson(json);
		if (Array.isArray(json.domain_names)) {
			json.domain_names = JSON.stringify(json.domain_names);
		}
		return json;
	}

	// Get domain names as array
	getDomainNamesArray() {
		if (Array.isArray(this.domain_names)) {
			return this.domain_names;
		}
		try {
			return JSON.parse(this.domain_names || '[]');
		} catch (e) {
			return [];
		}
	}
}

