import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
	children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
	const { user, logout, isAuthenticated } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();

	const handleLogout = () => {
		logout();
		navigate('/login');
	};

	if (!isAuthenticated && location.pathname !== '/login') {
		return null; // Will redirect
	}

	return (
		<div className="page">
			<header className="navbar navbar-expand-md navbar-light d-print-none">
				<div className="container-xl">
					<button
						className="navbar-toggler"
						type="button"
						data-bs-toggle="collapse"
						data-bs-target="#navbar-menu"
					>
						<span className="navbar-toggler-icon"></span>
					</button>
					<h1 className="navbar-brand navbar-brand-autodark d-none-navbar-horizontal pe-0 pe-md-3">
						<a href="/">
							<span className="navbar-brand-title">Caddy Proxy Manager</span>
						</a>
					</h1>
					<div className="navbar-nav flex-row order-md-last">
						<div className="nav-item">
							<div className="d-none d-xl-block pe-2">
								<div className="text-end">
									<div className="fw-semibold">{user?.name || user?.email}</div>
									<div className="small text-muted">Administrator</div>
								</div>
							</div>
						</div>
						<div className="nav-item">
							<button
								className="btn btn-outline-danger btn-sm ms-2"
								onClick={handleLogout}
								title="Logout"
							>
								<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="20" height="20" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
									<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
									<path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" />
									<path d="M7 12h14l-3 -3m0 6l3 -3" />
								</svg>
								<span className="d-none d-md-inline ms-1">Logout</span>
							</button>
						</div>
					</div>
					<div className="collapse navbar-collapse" id="navbar-menu">
						<div className="d-flex flex-column flex-md-row flex-fill align-items-stretch align-items-md-center">
							<ul className="navbar-nav">
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon"
												width="24"
												height="24"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M5 12l-2 0l9 -9l9 9l-2 0" />
												<path d="M5 12l0 7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2l0 -7" />
												<path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />
											</svg>
										</span>
										<span className="nav-link-title">Dashboard</span>
									</a>
								</li>
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/proxy-hosts' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/proxy-hosts');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon"
												width="24"
												height="24"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
												<path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
												<path d="M12 3l0 4" />
												<path d="M12 17l0 4" />
												<path d="M3 12l4 0" />
												<path d="M17 12l4 0" />
											</svg>
										</span>
										<span className="nav-link-title">Proxy Hosts</span>
									</a>
								</li>
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/redirection-hosts' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/redirection-hosts');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon"
												width="24"
												height="24"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M5 12l14 0" />
												<path d="M15 16l4 -4" />
												<path d="M15 8l4 4" />
											</svg>
										</span>
										<span className="nav-link-title">Redirections</span>
									</a>
								</li>
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/layer4-forwards' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/layer4-forwards');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon"
												width="24"
												height="24"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
												<path d="M12 3l0 4" />
												<path d="M12 17l0 4" />
												<path d="M3 12l4 0" />
												<path d="M17 12l4 0" />
											</svg>
										</span>
										<span className="nav-link-title">Layer 4</span>
									</a>
								</li>
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/users' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/users');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" /><path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" /></svg>
										</span>
										<span className="nav-link-title">Users</span>
									</a>
								</li>
								<li className="nav-item">
									<a
										className={`nav-link ${location.pathname === '/caddy' ? 'active' : ''}`}
										href="#"
										onClick={(e) => {
											e.preventDefault();
											navigate('/caddy');
										}}
									>
										<span className="nav-link-icon d-md-none d-lg-inline-block">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon"
												width="24"
												height="24"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
												<path d="M12 3l0 4" />
												<path d="M12 17l0 4" />
												<path d="M3 12l4 0" />
												<path d="M17 12l4 0" />
											</svg>
										</span>
										<span className="nav-link-title">Caddy</span>
									</a>
								</li>
							</ul>
						</div>
					</div>
				</div>
			</header>
			<div className="page-wrapper">
				<div className="page-body">{children}</div>
			</div>
		</div>
	);
};

