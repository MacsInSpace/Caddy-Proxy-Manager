import { Model } from 'objection';

export default class ProxyHost extends Model {
	static tableName = 'proxy_hosts';

	static jsonSchema = {
		type: 'object',
		required: ['domain_names', 'forward_host', 'forward_port'],
		properties: {
			id: { type: 'integer' },
			domain_names: { type: ['string', 'array'] }, // Can be string or array
			forward_host: { type: 'string' },
			forward_port: { type: 'integer', minimum: 1, maximum: 65535 },
			forward_scheme: { type: 'string', enum: ['http', 'https'] },
			ssl_enabled: { type: 'boolean' },
			access_list_id: { type: ['integer', 'null'] },
			basic_auth_user_ids: { type: ['string', 'null'] }, // JSON array of user IDs
			websockets_enabled: { type: 'boolean' },
			http_h1_enabled: { type: 'boolean' },
			http_h2_enabled: { type: 'boolean' },
			http_h3_enabled: { type: 'boolean' },
			load_balancing_policy: { type: 'string' },
			upstreams: { type: ['string', 'null'] }, // JSON array
			health_check_path: { type: ['string', 'null'] },
			health_check_interval: { type: ['integer', 'null'] },
			health_check_timeout: { type: ['integer', 'null'] },
			timeout_dial: { type: ['integer', 'null'] },
			timeout_read: { type: ['integer', 'null'] },
			timeout_write: { type: ['integer', 'null'] },
			custom_headers_up: { type: ['string', 'null'] }, // JSON object
			custom_headers_down: { type: ['string', 'null'] }, // JSON object
			tls_insecure_skip_verify: { type: 'boolean' },
			client_certificate_path: { type: ['string', 'null'] },
			advanced_config: { type: ['string', 'null'] },
			enabled: { type: 'boolean' },
			created_at: { type: 'string', format: 'date-time' },
			updated_at: { type: 'string', format: 'date-time' },
		},
	};

	// Relation mappings removed for now - can be added later if needed
	// static relationMappings = { ... };

	// Parse JSON fields and convert boolean fields from 0/1 to true/false
	$parseJson(json, opt) {
		json = super.$parseJson(json, opt);
		if (json.domain_names && typeof json.domain_names === 'string') {
			try {
				json.domain_names = JSON.parse(json.domain_names);
			} catch (e) {
				// Keep as string if invalid JSON
			}
		}
		if (json.upstreams && typeof json.upstreams === 'string') {
			try {
				json.upstreams = JSON.parse(json.upstreams);
			} catch (e) {
				json.upstreams = null;
			}
		}
		// Don't parse custom_headers_up/down here - keep them as strings for database storage
		// They will be parsed in $formatJson when reading for API responses
		// If they're objects (from API), stringifyJsonFields will handle converting them to strings
		if (json.custom_headers_up !== null && json.custom_headers_up !== undefined) {
			// If it's already a string, keep it as string (don't parse)
			// If it's an object, keep it as object (will be stringified in stringifyJsonFields)
			// Only set to null if it's explicitly null or undefined
		} else {
			json.custom_headers_up = null;
		}
		if (json.custom_headers_down !== null && json.custom_headers_down !== undefined) {
			// If it's already a string, keep it as string (don't parse)
			// If it's an object, keep it as object (will be stringified in stringifyJsonFields)
			// Only set to null if it's explicitly null or undefined
		} else {
			json.custom_headers_down = null;
		}
		// Convert boolean fields from 0/1 to true/false (SQLite stores booleans as 0/1)
		const booleanFields = ['ssl_enabled', 'websockets_enabled', 'http_h1_enabled', 'http_h2_enabled', 'http_h3_enabled', 'enabled', 'tls_insecure_skip_verify', 'is_disabled'];
		for (const field of booleanFields) {
			if (json[field] !== undefined && json[field] !== null) {
				if (json[field] === 0 || json[field] === '0' || json[field] === false) {
					json[field] = false;
				} else if (json[field] === 1 || json[field] === '1' || json[field] === true) {
					json[field] = true;
				}
			}
		}
		return json;
	}

	// Format JSON for API responses - parse strings to objects/arrays
	$formatJson(json) {
		json = super.$formatJson(json);
		// Parse JSON strings back to objects/arrays for API responses
		if (typeof json.domain_names === 'string') {
			try {
				json.domain_names = JSON.parse(json.domain_names);
			} catch (e) {
				// Keep as string if invalid
			}
		}
		if (typeof json.upstreams === 'string') {
			try {
				json.upstreams = JSON.parse(json.upstreams);
			} catch (e) {
				json.upstreams = null;
			}
		}
		// Parse custom headers from JSON strings to objects for API
		if (typeof json.custom_headers_up === 'string') {
			try {
				const parsed = JSON.parse(json.custom_headers_up);
				json.custom_headers_up = (parsed === null || parsed === 'null') ? null : parsed;
			} catch (e) {
				json.custom_headers_up = null;
			}
		} else if (json.custom_headers_up === null || json.custom_headers_up === undefined) {
			json.custom_headers_up = null;
		}
		if (typeof json.custom_headers_down === 'string') {
			try {
				const parsed = JSON.parse(json.custom_headers_down);
				json.custom_headers_down = (parsed === null || parsed === 'null') ? null : parsed;
			} catch (e) {
				json.custom_headers_down = null;
			}
		} else if (json.custom_headers_down === null || json.custom_headers_down === undefined) {
			json.custom_headers_down = null;
		}
		if (typeof json.basic_auth_user_ids === 'string') {
			try {
				json.basic_auth_user_ids = JSON.parse(json.basic_auth_user_ids);
			} catch (e) {
				json.basic_auth_user_ids = null;
			}
		}
		// Convert boolean fields from 0/1 to true/false (SQLite stores booleans as 0/1)
		const booleanFields = ['ssl_enabled', 'websockets_enabled', 'http_h1_enabled', 'http_h2_enabled', 'http_h3_enabled', 'enabled', 'tls_insecure_skip_verify'];
		for (const field of booleanFields) {
			if (json[field] !== undefined && json[field] !== null) {
				if (json[field] === 0 || json[field] === '0' || json[field] === false) {
					json[field] = false;
				} else if (json[field] === 1 || json[field] === '1' || json[field] === true) {
					json[field] = true;
				}
			}
		}
		return json;
	}

	// Stringify before saving to database
	async $beforeInsert(queryContext) {
		await super.$beforeInsert(queryContext);
		this.stringifyJsonFields();
	}

	async $beforeUpdate(queryContext) {
		await super.$beforeUpdate(queryContext);
		this.stringifyJsonFields();
	}

	stringifyJsonFields() {
		if (Array.isArray(this.domain_names)) {
			this.domain_names = JSON.stringify(this.domain_names);
		}
		if (Array.isArray(this.upstreams)) {
			this.upstreams = JSON.stringify(this.upstreams);
		}
		// Stringify custom_headers_up if it's an object, otherwise keep as string or null
		if (this.custom_headers_up !== null && this.custom_headers_up !== undefined) {
			if (typeof this.custom_headers_up === 'object' && !Array.isArray(this.custom_headers_up)) {
				this.custom_headers_up = JSON.stringify(this.custom_headers_up);
			} else if (typeof this.custom_headers_up !== 'string') {
				// If it's not a string and not an object, set to null
				this.custom_headers_up = null;
			}
			// If it's already a string, keep it as is
		} else {
			this.custom_headers_up = null;
		}
		// Stringify custom_headers_down if it's an object, otherwise keep as string or null
		if (this.custom_headers_down !== null && this.custom_headers_down !== undefined) {
			if (typeof this.custom_headers_down === 'object' && !Array.isArray(this.custom_headers_down)) {
				this.custom_headers_down = JSON.stringify(this.custom_headers_down);
			} else if (typeof this.custom_headers_down !== 'string') {
				// If it's not a string and not an object, set to null
				this.custom_headers_down = null;
			}
			// If it's already a string, keep it as is
		} else {
			this.custom_headers_down = null;
		}
		if (Array.isArray(this.basic_auth_user_ids)) {
			this.basic_auth_user_ids = JSON.stringify(this.basic_auth_user_ids);
		}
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

	// Get upstreams as array
	getUpstreamsArray() {
		if (Array.isArray(this.upstreams)) {
			return this.upstreams;
		}
		if (!this.upstreams) {
			// Return single upstream from forward_host/port
			return [`${this.forward_scheme || 'http'}://${this.forward_host}:${this.forward_port}`];
		}
		try {
			return JSON.parse(this.upstreams);
		} catch (e) {
			return [`${this.forward_scheme || 'http'}://${this.forward_host}:${this.forward_port}`];
		}
	}
}

