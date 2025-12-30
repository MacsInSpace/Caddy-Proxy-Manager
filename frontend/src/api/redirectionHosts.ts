import { apiClient } from './client';

export interface RedirectionHost {
	id: number;
	domain_names: string | string[];
	redirect_to: string;
	redirect_type: 301 | 302 | 307 | 308;
	preserve_path: boolean;
	enabled: boolean;
	created_at: string;
	updated_at: string;
}

export interface CreateRedirectionHostDto {
	domain_names: string | string[];
	redirect_to: string;
	redirect_type?: 301 | 302 | 307 | 308;
	preserve_path?: boolean;
	enabled?: boolean;
}

export const redirectionHostsApi = {
	getAll: () => apiClient.get<RedirectionHost[]>('/redirection-hosts'),
	getById: (id: number) => apiClient.get<RedirectionHost>(`/redirection-hosts/${id}`),
	create: (data: CreateRedirectionHostDto) =>
		apiClient.post<RedirectionHost>('/redirection-hosts', data),
	update: (id: number, data: Partial<CreateRedirectionHostDto>) =>
		apiClient.put<RedirectionHost>(`/redirection-hosts/${id}`, data),
	delete: (id: number) => apiClient.delete(`/redirection-hosts/${id}`),
	toggle: (id: number) => apiClient.patch<RedirectionHost>(`/redirection-hosts/${id}/toggle`),
};

