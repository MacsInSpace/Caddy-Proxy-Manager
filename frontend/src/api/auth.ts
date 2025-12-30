import { apiClient } from './client';

export interface User {
	id: number;
	email: string;
	name?: string;
	is_disabled: boolean;
	created_at: string;
	updated_at: string;
}

export interface LoginDto {
	email: string;
	password: string;
}

export interface LoginResponse {
	token: string;
	user: User;
}

export const authApi = {
	login: (data: LoginDto) => apiClient.post<LoginResponse>('/auth/login', data),
	logout: () => apiClient.post('/auth/logout'),
	me: () => apiClient.get<User>('/auth/me'),
};

