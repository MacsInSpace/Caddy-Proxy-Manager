import { apiClient } from './client';

export interface ProxyHost {
	id: number;
	domain_names: string | string[];
	forward_host: string;
	forward_port: number;
	forward_scheme: 'http' | 'https';
	ssl_enabled: boolean;
	access_list_id?: number;
	basic_auth_user_ids?: number[] | string; // Array of user IDs or JSON string
	websockets_enabled: boolean;
	http_h1_enabled?: boolean;
	http_h2_enabled?: boolean;
	http_h3_enabled?: boolean;
	load_balancing_policy?: string;
	upstreams?: string | string[];
	health_check_path?: string;
	health_check_interval?: number;
	health_check_timeout?: number;
	timeout_dial?: number;
	timeout_read?: number;
	timeout_write?: number;
	custom_headers_up?: string | Record<string, string>;
	custom_headers_down?: string | Record<string, string>;
	tls_insecure_skip_verify: boolean;
	client_certificate_path?: string;
	advanced_config?: string;
	enabled: boolean;
	created_at: string;
	updated_at: string;
	access_list?: any;
}

export interface CreateProxyHostDto {
	domain_names: string | string[];
	forward_host: string;
	forward_port: number;
	forward_scheme?: 'http' | 'https';
	ssl_enabled?: boolean;
	access_list_id?: number;
	basic_auth_user_ids?: number[] | string; // Array of user IDs for basic auth (or JSON string)
	websockets_enabled?: boolean;
	http_h1_enabled?: boolean;
	http_h2_enabled?: boolean;
	http_h3_enabled?: boolean;
	load_balancing_policy?: string;
	upstreams?: string[];
	health_check_path?: string;
	health_check_interval?: number;
	health_check_timeout?: number;
	timeout_dial?: number;
	timeout_read?: number;
	timeout_write?: number;
	custom_headers_up?: Record<string, string>;
	custom_headers_down?: Record<string, string>;
	tls_insecure_skip_verify?: boolean;
	client_certificate_path?: string;
	advanced_config?: string;
	enabled?: boolean;
}

export const proxyHostsApi = {
	getAll: () => apiClient.get<ProxyHost[]>('/proxy-hosts'),
	getById: (id: number) => apiClient.get<ProxyHost>(`/proxy-hosts/${id}`),
	create: (data: CreateProxyHostDto) => apiClient.post<ProxyHost>('/proxy-hosts', data),
	update: (id: number, data: Partial<CreateProxyHostDto>) =>
		apiClient.put<ProxyHost>(`/proxy-hosts/${id}`, data),
	delete: (id: number) => apiClient.delete(`/proxy-hosts/${id}`),
	toggle: (id: number) => apiClient.patch<ProxyHost>(`/proxy-hosts/${id}/toggle`),
};

