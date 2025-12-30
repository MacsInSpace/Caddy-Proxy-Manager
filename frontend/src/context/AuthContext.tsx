import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, User } from '../api/auth';
import { apiClient } from '../api/client';

interface AuthContextType {
	user: User | null;
	token: string | null;
	login: (email: string, password: string) => Promise<void>;
	logout: () => void;
	isAuthenticated: boolean;
	loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [user, setUser] = useState<User | null>(null);
	const [token, setToken] = useState<string | null>(apiClient.getToken());
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		// Check if user is already logged in
		if (token) {
			apiClient.setToken(token);
			authApi
				.me()
				.then((response) => {
					if (response.success && response.data) {
						setUser(response.data);
					} else {
						// Token invalid, clear it
						setToken(null);
						apiClient.setToken(null);
					}
				})
				.catch(() => {
					setToken(null);
					apiClient.setToken(null);
				})
				.finally(() => setLoading(false));
		} else {
			setLoading(false);
		}
	}, [token]);

	const login = async (email: string, password: string) => {
		try {
			const response = await authApi.login({ email, password });
			if (response.success && response.data) {
				const { token: newToken, user: newUser } = response.data;
				if (newToken && newUser) {
					setToken(newToken);
					setUser(newUser);
					apiClient.setToken(newToken);
				} else {
					throw new Error('Invalid response format from server');
				}
			} else {
				throw new Error(response.message || 'Login failed');
			}
		} catch (error: any) {
			console.error('Login error:', error);
			if (error.message === 'Failed to fetch' || error.message.includes('Network error')) {
				throw new Error('Cannot connect to server. Please check if the API is running and accessible.');
			}
			throw error;
		}
	};

	const logout = () => {
		setToken(null);
		setUser(null);
		apiClient.setToken(null);
		authApi.logout().catch(() => {
			// Ignore logout errors
		});
	};

	return (
		<AuthContext.Provider
			value={{
				user,
				token,
				login,
				logout,
				isAuthenticated: !!user && !!token,
				loading,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
};

export const useAuth = () => {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error('useAuth must be used within an AuthProvider');
	}
	return context;
};

