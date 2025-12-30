import { apiClient } from './client';

export interface User {
	id: number;
	email: string;
	name?: string;
	is_disabled: boolean;
	can_manage_caddy?: boolean;
	created_at: string;
	updated_at: string;
}

export interface CreateUserDto {
	email: string;
	password: string;
	name?: string;
	is_disabled?: boolean;
	can_manage_caddy?: boolean;
}

export interface UpdateUserDto {
	email?: string;
	password?: string;
	name?: string;
	is_disabled?: boolean;
	can_manage_caddy?: boolean;
}

export const usersApi = {
	getAll: () => apiClient.get<User[]>('/users'),
	getById: (id: number) => apiClient.get<User>(`/users/${id}`),
	create: (data: CreateUserDto) => apiClient.post<User>('/users', data),
	update: (id: number, data: UpdateUserDto) => apiClient.put<User>(`/users/${id}`, data),
	delete: (id: number) => apiClient.delete(`/users/${id}`),
};

