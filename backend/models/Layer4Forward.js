import { Model } from 'objection';

class Layer4Forward extends Model {
	static get tableName() {
		return 'layer4_forwards';
	}

	static get jsonSchema() {
		return {
			type: 'object',
			required: ['name', 'listen_port', 'upstream_host', 'upstream_port', 'protocol'],
			properties: {
				id: { type: 'integer' },
				name: { type: 'string', minLength: 1, maxLength: 255 },
				description: { type: ['string', 'null'] },
				listen_port: { type: 'integer', minimum: 1, maximum: 65535 },
				protocol: { type: 'string', enum: ['tcp', 'udp'] },
				upstream_host: { type: 'string', minLength: 1 },
				upstream_port: { type: 'integer', minimum: 1, maximum: 65535 },
				enabled: { type: 'boolean' },
				created_at: { type: 'string', format: 'date-time' },
				updated_at: { type: 'string', format: 'date-time' },
			},
		};
	}
}

export default Layer4Forward;
