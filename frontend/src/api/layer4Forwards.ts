import { apiClient } from './client';

export interface Layer4Forward {
	id: number;
	listen_port: number;
	upstream_host: string;
	upstream_port: number;
	protocol: 'tcp' | 'udp';
	name: string;
	description?: string;
	enabled: boolean;
	created_at: string;
	updated_at: string;
}

export interface CreateLayer4ForwardDto {
	listen_port: number;
	upstream_host: string;
	upstream_port: number;
	protocol?: 'tcp' | 'udp';
	name: string;
	description?: string;
	enabled?: boolean;
}

export const layer4ForwardsApi = {
	getAll: () => apiClient.get<Layer4Forward[]>('/layer4-forwards'),
	getById: (id: number) => apiClient.get<Layer4Forward>(`/layer4-forwards/${id}`),
	create: (data: CreateLayer4ForwardDto) => apiClient.post<Layer4Forward>('/layer4-forwards', data),
	update: (id: number, data: Partial<CreateLayer4ForwardDto>) =>
		apiClient.put<Layer4Forward>(`/layer4-forwards/${id}`, data),
	delete: (id: number) => apiClient.delete(`/layer4-forwards/${id}`),
	toggle: (id: number) => apiClient.patch<Layer4Forward>(`/layer4-forwards/${id}/toggle`),
};

