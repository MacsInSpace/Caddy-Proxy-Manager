const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || '/api';

export interface ApiResponse<T = any> {
	success: boolean;
	data?: T;
	message?: string;
}

class ApiClient {
	private baseUrl: string;
	private token: string | null = null;

	constructor(baseUrl: string) {
		this.baseUrl = baseUrl;
		// Load token from localStorage
		if (typeof window !== 'undefined') {
			this.token = localStorage.getItem('auth_token');
		}
	}

	setToken(token: string | null) {
		this.token = token;
		if (token && typeof window !== 'undefined') {
			localStorage.setItem('auth_token', token);
		} else if (typeof window !== 'undefined') {
			localStorage.removeItem('auth_token');
		}
	}

	getToken(): string | null {
		return this.token;
	}

	private async request<T>(
		endpoint: string,
		options: RequestInit = {},
		retries: number = 0
	): Promise<ApiResponse<T>> {
		const url = `${this.baseUrl}${endpoint}`;
		const headers: HeadersInit = {
			'Content-Type': 'application/json',
			...options.headers,
		};

		if (this.token) {
			(headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
		}

		try {
			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
			
			const response = await fetch(url, {
				...options,
				headers,
				signal: controller.signal,
			});
			
			clearTimeout(timeoutId);

			// Handle non-JSON responses
			if (!response.ok && response.status !== 200) {
				let errorMessage = `HTTP error! status: ${response.status}`;
				try {
					const errorData = await response.json();
					errorMessage = errorData.message || errorMessage;
				} catch {
					// Not JSON, use status text
					errorMessage = response.statusText || errorMessage;
				}
				throw new Error(errorMessage);
			}

			const data = await response.json();
			return data;
		} catch (error: any) {
			console.error('API request failed:', error);
			
			// For service control operations (start/stop/restart/reload), retry on network errors
			// This handles the case where Caddy is restarting and temporarily unavailable
			const isServiceControl = endpoint.includes('/caddy/start') || 
			                        endpoint.includes('/caddy/stop') || 
			                        endpoint.includes('/caddy/restart') || 
			                        endpoint.includes('/caddy/reload');
			
			const isNetworkError = error.message === 'Failed to fetch' || 
			                      error.name === 'TypeError' || 
			                      error.name === 'AbortError' ||
			                      (error.message && error.message.includes('Network error'));
			
			if (isServiceControl && retries < 2 && isNetworkError) {
				// Wait before retrying (exponential backoff)
				const delay = Math.min(1000 * Math.pow(2, retries), 3000);
				console.log(`Retrying request after ${delay}ms (retry ${retries + 1}/2)`);
				await new Promise(resolve => setTimeout(resolve, delay));
				return this.request<T>(endpoint, options, retries + 1);
			}
			
			// Provide more helpful error messages
			if (isNetworkError) {
				if (isServiceControl) {
					throw new Error('Network error: Cannot connect to the API server. This may be temporary if Caddy is restarting. The operation may have succeeded - please check the service status.');
				}
				throw new Error('Network error: Cannot connect to the API server. Please check your connection and that the server is running.');
			}
			
			throw error;
		}
	}

	async get<T>(endpoint: string): Promise<ApiResponse<T>> {
		return this.request<T>(endpoint, { method: 'GET' });
	}

	async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
		return this.request<T>(endpoint, {
			method: 'POST',
			body: JSON.stringify(body),
		});
	}

	async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
		return this.request<T>(endpoint, {
			method: 'PUT',
			body: JSON.stringify(body),
		});
	}

	async patch<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
		return this.request<T>(endpoint, {
			method: 'PATCH',
			body: JSON.stringify(body),
		});
	}

	async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
		return this.request<T>(endpoint, { method: 'DELETE' });
	}
}

export const apiClient = new ApiClient(API_BASE_URL);

