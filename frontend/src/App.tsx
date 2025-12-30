import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import '@tabler/core/dist/css/tabler.min.css';
import './App.css';

import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import ProxyHosts from './pages/ProxyHosts';
import RedirectionHosts from './pages/RedirectionHosts';
import CaddyManagement from './pages/CaddyManagement';
import Layer4Forwards from './pages/Layer4Forwards';
import UserManagement from './pages/UserManagement';

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			retry: 1,
		},
	},
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const { isAuthenticated, loading } = useAuth();

	if (loading) {
		return (
			<div className="page">
				<div className="page-body">
					<div className="container-xl">
						<div className="text-center py-5">
							<div className="spinner-border" role="status">
								<span className="visually-hidden">Loading...</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		);
	}

	if (!isAuthenticated) {
		return <Navigate to="/login" replace />;
	}

	return <>{children}</>;
};

function AppRoutes() {
	return (
		<Routes>
			<Route path="/login" element={<Login />} />
			<Route
				path="/"
				element={
					<ProtectedRoute>
						<Layout>
							<Dashboard />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/proxy-hosts"
				element={
					<ProtectedRoute>
						<Layout>
							<ProxyHosts />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/redirection-hosts"
				element={
					<ProtectedRoute>
						<Layout>
							<RedirectionHosts />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/caddy"
				element={
					<ProtectedRoute>
						<Layout>
							<CaddyManagement />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/layer4-forwards"
				element={
					<ProtectedRoute>
						<Layout>
							<Layer4Forwards />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/users"
				element={
					<ProtectedRoute>
						<Layout>
							<UserManagement />
						</Layout>
					</ProtectedRoute>
				}
			/>
			<Route path="*" element={<Navigate to="/" replace />} />
		</Routes>
	);
}

function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<AuthProvider>
				<BrowserRouter>
					<AppRoutes />
				</BrowserRouter>
				<ToastContainer position="top-right" autoClose={3000} />
			</AuthProvider>
		</QueryClientProvider>
	);
}

export default App;

