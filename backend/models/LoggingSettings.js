import { Model } from 'objection';

export default class LoggingSettings extends Model {
	static tableName = 'logging_settings';

	static jsonSchema = {
		type: 'object',
		properties: {
			id: { type: 'integer' },
			enabled: { type: 'boolean' },
			output: { type: 'string', enum: ['stdout', 'stderr', 'file'] },
			format: { type: 'string', enum: ['console', 'json', 'jsonl'] },
			level: { type: 'string', enum: ['DEBUG', 'INFO', 'WARN', 'ERROR'] },
			include_timestamp: { type: 'boolean' },
			file_path: { type: ['string', 'null'] },
			file_roll_size: { type: ['string', 'null'] }, // e.g., "1000mb"
			file_roll_keep: { type: ['integer', 'null'] },
			file_roll_keep_for: { type: ['string', 'null'] }, // e.g., "168h"
			created_at: { type: 'string', format: 'date-time' },
			updated_at: { type: 'string', format: 'date-time' },
		},
	};

	// Ensure we always have a single row
	static async getSettings() {
		let settings = await this.query().first();
		if (!settings) {
			// Create default settings
			settings = await this.query().insert({
				enabled: true,
				output: 'stdout',
				format: 'console',
				level: 'INFO',
				include_timestamp: true,
			});
		}
		return settings;
	}

	// Update or create settings
	static async updateSettings(data) {
		const existing = await this.query().first();
		if (existing) {
			return await this.query().findById(existing.id).patch(data);
		} else {
			return await this.query().insert(data);
		}
	}
}

