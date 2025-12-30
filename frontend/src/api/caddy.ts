import { apiClient } from './client';

export interface CaddyStatus {
	success: boolean;
	running: boolean;
	apiResponding: boolean;
	status: string;
	systemdStatus?: {
		loaded?: boolean;
		active?: boolean;
		raw?: string;
	};
	adminApiInfo?: any;
	adminApiError?: string;
	processInfo?: {
		user?: string;
		pid?: string;
		cpu?: string;
		mem?: string;
		vsz?: string;
		rss?: string;
	};
}

export interface CaddyLogsResponse {
	success: boolean;
	logType: string;
	lines: number;
	content: string;
	message?: string;
}

export interface CaddyfileResponse {
	success: boolean;
	content?: string;
	message?: string;
}

export interface ValidationResponse {
	success: boolean;
	valid: boolean;
	message: string;
}

export interface RegenerateResponse {
	success: boolean;
	valid: boolean;
	message: string;
	reloaded?: boolean;
	reloadError?: string;
}

export interface Layer4SupportResponse {
	success: boolean;
	hasSupport: boolean;
	version: string | null;
	versionSupports: boolean;
	note: string;
}

export interface LoggingSettings {
	id?: number;
	enabled: boolean;
	output: 'stdout' | 'stderr' | 'file';
	format: 'console' | 'json' | 'jsonl';
	level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
	include_timestamp?: boolean;
	file_path?: string | null;
	file_roll_size?: string | null; // e.g., "1000mb"
	file_roll_keep?: number | null;
	file_roll_keep_for?: string | null; // e.g., "168h"
	created_at?: string;
	updated_at?: string;
}

export interface ImportResponse {
	success: boolean;
	imported: {
		proxyHosts: number;
		redirections: number;
		layer4Forwards: number;
	};
	skipped: {
		proxyHosts: Array<{ domains: string; reason: string }>;
		redirections: Array<{ domains: string; reason: string }>;
		layer4Forwards: Array<{ port: number; reason: string }>;
	};
	errors: string[];
	warnings: string[];
}

export const caddyApi = {
	getStatus: () => apiClient.get<CaddyStatus>('/caddy/status'),
	getLogs: (type: 'access' | 'error' | 'journal' = 'access', lines: number = 100) =>
		apiClient.get<CaddyLogsResponse>(`/caddy/logs?type=${type}&lines=${lines}`),
	start: () => apiClient.post('/caddy/start'),
	stop: () => apiClient.post('/caddy/stop'),
	reload: () => apiClient.post('/caddy/reload'),
	restart: () => apiClient.post('/caddy/restart'),
	validate: () => apiClient.post<ValidationResponse>('/caddy/validate'),
	format: () => apiClient.post('/caddy/format'),
	getCaddyfile: () => apiClient.get<CaddyfileResponse>('/caddy/caddyfile'),
	regenerate: () => apiClient.post<RegenerateResponse>('/caddy/regenerate'),
	getLayer4Support: () => apiClient.get<Layer4SupportResponse>('/caddy/layer4-support'),
	importCaddyfile: () => apiClient.post<ImportResponse>('/caddy/import'),
	importCaddyfileFromFile: (content: string) => apiClient.post<ImportResponse>('/caddy/import-file', { content }),
	getLoggingSettings: () => apiClient.get<LoggingSettings>('/caddy/logging'),
	updateLoggingSettings: (settings: Partial<LoggingSettings>) => apiClient.put<LoggingSettings>('/caddy/logging', settings),
	exportCaddyfile: async () => {
		// Get base URL from apiClient - need to access private property
		const baseUrl = '/api'; // Default API base URL
		const token = apiClient.getToken();
		const response = await fetch(`${baseUrl}/caddy/export`, {
			headers: {
				'Authorization': `Bearer ${token}`,
			},
		});
		if (!response.ok) {
			const error = await response.json().catch(() => ({ message: 'Failed to export Caddyfile' }));
			throw new Error(error.message || 'Failed to export Caddyfile');
		}
		return response.text();
	},
};
