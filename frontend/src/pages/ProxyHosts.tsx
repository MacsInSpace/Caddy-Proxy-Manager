import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { proxyHostsApi, ProxyHost, CreateProxyHostDto } from '../api/proxyHosts';
import { usersApi } from '../api/users';
import { toast } from 'react-toastify';

// Common headers with their default values/options - defined outside component for better scope
const COMMON_HEADERS_UP = [
	{ name: 'Host', defaultValue: '{host}', options: ['{host}', '{>Host}'], tooltip: 'Sets the Host header for the upstream request. Overrides the Host header sent to the upstream server.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
	{ name: 'X-Forwarded-Proto', defaultValue: 'https', options: ['https', 'http', '{scheme}'], tooltip: 'Specifies the protocol (HTTP or HTTPS) used by the client. Indicates the protocol used by the client.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
	{ name: 'X-Real-IP', defaultValue: '{remote_host}', options: ['{remote_host}', '{remote}'], tooltip: 'Forwards the client\'s IP address to the upstream server.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
	{ name: 'X-Forwarded-For', defaultValue: '{remote_host}', options: ['{remote_host}', '{remote}'], note: 'Caddy handles this automatically', tooltip: 'Appends the client\'s IP to the X-Forwarded-For header. Caddy automatically handles this, but you can override it.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
	{ name: 'Upgrade', defaultValue: '{>Upgrade}', options: ['{>Upgrade}'], note: 'For WebSocket support', tooltip: 'Forwards the Upgrade header for WebSocket connections. Required for WebSocket support.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#websocket' },
	{ name: 'Connection', defaultValue: '{>Connection}', options: ['{>Connection}'], note: 'For WebSocket support', tooltip: 'Forwards the Connection header for WebSocket connections. Required for WebSocket support.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#websocket' },
	{ name: 'Authorization', defaultValue: '', options: [], isCustom: true, tooltip: 'Sends authentication credentials (Bearer token, Basic auth, etc.) to the upstream server.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
	{ name: 'X-API-Key', defaultValue: '', options: [], isCustom: true, tooltip: 'Custom header for API key authentication. Send your API key to the upstream server.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers' },
];

const COMMON_HEADERS_DOWN = [
	{ name: 'Cache-Control', defaultValue: 'no-cache', options: ['no-cache', 'no-store', 'max-age=0'], tooltip: 'Controls caching behavior. Prevents the browser from caching the response.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/header' },
	{ name: 'X-Frame-Options', defaultValue: 'DENY', options: ['DENY', 'SAMEORIGIN'], tooltip: 'Controls whether the browser should allow the page to be displayed in a frame. Prevents clickjacking attacks.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/header' },
	{ name: 'X-Content-Type-Options', defaultValue: 'nosniff', options: ['nosniff'], tooltip: 'Prevents browsers from MIME-sniffing the response. Forces browsers to respect the Content-Type header.', docUrl: 'https://caddyserver.com/docs/caddyfile/directives/header' },
];

export default function ProxyHosts() {
	const [showModal, setShowModal] = useState(false);
	const [editingHost, setEditingHost] = useState<ProxyHost | null>(null);
	const queryClient = useQueryClient();
	const [searchParams, setSearchParams] = useSearchParams();

	const { data: hosts, isLoading } = useQuery({
		queryKey: ['proxyHosts'],
		queryFn: async () => {
			const response = await proxyHostsApi.getAll();
			return response.data || [];
		},
	});

	// Check for edit parameter in URL (from dashboard)
	useEffect(() => {
		const editId = searchParams.get('edit');
		if (editId && !showModal && hosts) {
			const hostId = parseInt(editId);
			if (hostId) {
				const hostToEdit = hosts.find((h) => h.id === hostId);
				if (hostToEdit) {
					setEditingHost(hostToEdit);
					setShowModal(true);
					// Remove edit param from URL
					searchParams.delete('edit');
					setSearchParams(searchParams, { replace: true });
				}
			}
		}
	}, [searchParams, showModal, hosts, setSearchParams]);

	const deleteMutation = useMutation({
		mutationFn: (id: number) => proxyHostsApi.delete(id),
		onSuccess: () => {
			toast.success('Proxy host deleted');
			queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
		},
		onError: (error: any) => {
			toast.error(error.message || 'Failed to delete proxy host');
		},
	});

	const toggleMutation = useMutation({
		mutationFn: (id: number) => proxyHostsApi.toggle(id),
		onSuccess: () => {
			toast.success('Proxy host updated');
			queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
		},
		onError: (error: any) => {
			toast.error(error.message || 'Failed to update proxy host');
		},
	});

	const handleDelete = (id: number) => {
		if (confirm('Are you sure you want to delete this proxy host?')) {
			deleteMutation.mutate(id);
		}
	};

	const handleToggle = (id: number) => {
		toggleMutation.mutate(id);
	};

	const handleEdit = (host: ProxyHost) => {
		setEditingHost(host);
		setShowModal(true);
	};

	const handleNew = () => {
		setEditingHost(null);
		setShowModal(true);
	};

	if (showModal) {
		return (
			<ProxyHostModal
				host={editingHost}
				onClose={() => {
					setShowModal(false);
					setEditingHost(null);
				}}
			/>
		);
	}

	return (
		<div className="page-header d-print-none">
			<div className="container-xl">
				<div className="row g-2 align-items-center">
					<div className="col">
						<h2 className="page-title">Proxy Hosts</h2>
					</div>
					<div className="col-auto ms-auto">
						<button className="btn btn-primary" onClick={handleNew}>
							Add Proxy Host
						</button>
					</div>
				</div>
			</div>
			<div className="page-body">
				<div className="container-xl">
					<div className="card">
						<div className="table-responsive">
							<table className="table table-vcenter card-table">
								<thead>
									<tr>
										<th>Domain Names</th>
										<th>Forward To</th>
										<th>WebSocket</th>
										<th>Status</th>
										<th className="w-1">Actions</th>
									</tr>
								</thead>
								<tbody>
									{isLoading ? (
										<tr>
											<td colSpan={5} className="text-center">
												<div className="spinner-border" role="status">
													<span className="visually-hidden">Loading...</span>
												</div>
											</td>
										</tr>
									) : hosts && hosts.length > 0 ? (
										hosts.map((host) => {
											// Parse domain_names - could be array, JSON string, or single string
											let domains: string[] = [];
											if (Array.isArray(host.domain_names)) {
												domains = host.domain_names;
											} else if (typeof host.domain_names === 'string') {
												try {
													const parsed = JSON.parse(host.domain_names);
													domains = Array.isArray(parsed) ? parsed : [parsed];
												} catch {
													// Not JSON, treat as single domain
													domains = [host.domain_names];
												}
											}
											return (
												<tr key={host.id}>
													<td>
														<div>
															{domains.map((d, i) => (
																<span key={i} className="badge bg-blue text-white me-1">
																	{d}
																</span>
															))}
														</div>
													</td>
													<td>
														{host.forward_scheme}://{host.forward_host}:{host.forward_port}
													</td>
														<td>
															{host.websockets_enabled ? (
																<span className="badge bg-success text-white">Enabled</span>
															) : (
																<span className="badge bg-secondary text-white">Disabled</span>
															)}
														</td>
													<td>
														<label className="form-check form-switch">
															<input
																className="form-check-input"
																type="checkbox"
																checked={host.enabled}
																onChange={() => handleToggle(host.id)}
															/>
															<span className="form-check-label">
																{host.enabled ? 'Enabled' : 'Disabled'}
															</span>
														</label>
													</td>
													<td>
														<div className="btn-list">
															<button
																className="btn btn-sm"
																onClick={() => handleEdit(host)}
															>
																Edit
															</button>
															<button
																className="btn btn-sm btn-danger"
																onClick={() => handleDelete(host.id)}
															>
																Delete
															</button>
														</div>
													</td>
												</tr>
											);
										})
									) : (
										<tr>
											<td colSpan={5} className="text-center text-muted">
												No proxy hosts yet. <button className="btn btn-sm btn-link" onClick={handleNew}>Create one</button>
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

function ProxyHostModal({ host, onClose }: { host: ProxyHost | null; onClose: () => void }) {
	// Parse basic_auth_user_ids from host
	const getBasicAuthUserIds = () => {
		if (!host?.basic_auth_user_ids) return [];
		if (Array.isArray(host.basic_auth_user_ids)) return host.basic_auth_user_ids;
		try {
			return JSON.parse(host.basic_auth_user_ids as string);
		} catch {
			return [];
		}
	};

	const basicAuthUserIds = getBasicAuthUserIds();
	const [basicAuthEnabled, setBasicAuthEnabled] = useState(basicAuthUserIds.length > 0 || (host?.basic_auth_user_ids !== undefined && host?.basic_auth_user_ids !== null));

	const [formData, setFormData] = useState<CreateProxyHostDto>({
		domain_names: host?.domain_names || '',
		forward_host: host?.forward_host || '',
		forward_port: host?.forward_port || 80,
		forward_scheme: host?.forward_scheme || 'http',
		ssl_enabled: host?.ssl_enabled ?? true,
		websockets_enabled: host?.websockets_enabled ?? true,
		http_h1_enabled: host?.http_h1_enabled ?? true,
		http_h2_enabled: host?.http_h2_enabled ?? true,
		http_h3_enabled: host?.http_h3_enabled ?? false,
		enabled: host?.enabled ?? true,
		load_balancing_policy: host?.load_balancing_policy || 'round_robin',
		tls_insecure_skip_verify: host?.tls_insecure_skip_verify === true || (typeof host?.tls_insecure_skip_verify === 'number' && host.tls_insecure_skip_verify === 1),
		basic_auth_user_ids: basicAuthUserIds,
		custom_headers_up: (() => {
			// Handle null, undefined, empty string, or string "null"
			if (!host?.custom_headers_up || host.custom_headers_up === null || host.custom_headers_up === 'null') {
				return {};
			}
			try {
				let headers = typeof host.custom_headers_up === 'string' 
					? JSON.parse(host.custom_headers_up) 
					: host.custom_headers_up;
				// Handle parsed null value or invalid types
				if (headers === null || headers === undefined || typeof headers !== 'object' || Array.isArray(headers)) {
					return {};
				}
				return headers;
			} catch (e) {
				return {};
			}
		})(),
		custom_headers_down: (() => {
			// Handle null, undefined, empty string, or string "null"
			if (!host?.custom_headers_down || host.custom_headers_down === null || host.custom_headers_down === 'null') {
				return {};
			}
			try {
				let headers = typeof host.custom_headers_down === 'string' 
					? JSON.parse(host.custom_headers_down) 
					: host.custom_headers_down;
				// Handle parsed null value or invalid types
				if (headers === null || headers === undefined || typeof headers !== 'object' || Array.isArray(headers)) {
					return {};
				}
				return headers;
			} catch (e) {
				return {};
			}
		})(),
		health_check_path: host?.health_check_path || '',
		health_check_interval: host?.health_check_interval || 30000,
		health_check_timeout: host?.health_check_timeout || 5000,
		timeout_dial: host?.timeout_dial || undefined,
		timeout_read: host?.timeout_read || undefined,
		timeout_write: host?.timeout_write || undefined,
	});
	const [showAdvanced, setShowAdvanced] = useState(false);

	// Parse custom headers into object format
	const parseHeadersFromHost = (headersField: any) => {
		if (!headersField || headersField === null || headersField === 'null') {
			return {};
		}
		try {
			let headers = headersField;
			if (typeof headers === 'string') {
				if (headers === 'null' || headers.trim() === 'null') {
					return {};
				}
				headers = JSON.parse(headers);
			}
			if (headers === null || headers === undefined || typeof headers !== 'object' || Array.isArray(headers)) {
				return {};
			}
			return headers;
		} catch (e) {
			return {};
		}
	};

	// Use the constants defined outside the component
	const commonHeadersUp = COMMON_HEADERS_UP;
	const commonHeadersDown = COMMON_HEADERS_DOWN;

	// State for managed headers (common headers with checkboxes)
	const [managedHeadersUp, setManagedHeadersUp] = useState<Record<string, { value: string; enabled: boolean }>>(() => {
		const parsed = parseHeadersFromHost(host?.custom_headers_up);
		const managed: Record<string, { value: string; enabled: boolean }> = {};
		commonHeadersUp.forEach(header => {
			if (parsed[header.name]) {
				managed[header.name] = { value: parsed[header.name] as string, enabled: true };
			} else {
				managed[header.name] = { value: header.defaultValue, enabled: false };
			}
		});
		return managed;
	});

	// State for custom headers (other headers not in common list)
	const [customHeadersUpText, setCustomHeadersUpText] = useState(() => {
		const parsed = parseHeadersFromHost(host?.custom_headers_up);
		const commonNames = new Set(COMMON_HEADERS_UP.map(h => h.name));
		const custom: Record<string, string> = {};
		Object.entries(parsed).forEach(([key, value]) => {
			if (!commonNames.has(key)) {
				custom[key] = value as string;
			}
		});
		if (Object.keys(custom).length === 0) return '';
		return Object.entries(custom).map(([k, v]) => `${k}: ${v}`).join('\n');
	});

	// Similar for headers down
	const [managedHeadersDown, setManagedHeadersDown] = useState<Record<string, { value: string; enabled: boolean }>>(() => {
		const parsed = parseHeadersFromHost(host?.custom_headers_down);
		const managed: Record<string, { value: string; enabled: boolean }> = {};
		commonHeadersDown.forEach(header => {
			if (parsed[header.name]) {
				managed[header.name] = { value: parsed[header.name] as string, enabled: true };
			} else {
				managed[header.name] = { value: header.defaultValue, enabled: false };
			}
		});
		return managed;
	});

	const [customHeadersDownText, setCustomHeadersDownText] = useState(() => {
		const parsed = parseHeadersFromHost(host?.custom_headers_down);
		const commonNames = new Set(COMMON_HEADERS_DOWN.map(h => h.name));
		const custom: Record<string, string> = {};
		Object.entries(parsed).forEach(([key, value]) => {
			if (!commonNames.has(key)) {
				custom[key] = value as string;
			}
		});
		if (Object.keys(custom).length === 0) return '';
		return Object.entries(custom).map(([k, v]) => `${k}: ${v}`).join('\n');
	});

	// Fetch all users for basic auth selection
	const { data: allUsers } = useQuery({
		queryKey: ['users'],
		queryFn: async () => {
			const response = await usersApi.getAll();
			return response.data || [];
		},
	});
	const [domainInput, setDomainInput] = useState(() => {
		if (!host?.domain_names) return '';
		if (Array.isArray(host.domain_names)) {
			return host.domain_names.join('\n');
		}
		// Try to parse as JSON if it's a string
		if (typeof host.domain_names === 'string') {
			try {
				const parsed = JSON.parse(host.domain_names);
				if (Array.isArray(parsed)) {
					return parsed.join('\n');
				}
			} catch (e) {
				// Not JSON, use as-is
			}
			return host.domain_names;
		}
		return '';
	});
	const queryClient = useQueryClient();

	const createMutation = useMutation({
		mutationFn: (data: CreateProxyHostDto) => proxyHostsApi.create(data),
		onSuccess: () => {
			toast.success('Proxy host created');
			queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.message || 'Failed to create proxy host');
		},
	});

	const updateMutation = useMutation({
		mutationFn: (data: Partial<CreateProxyHostDto>) =>
			proxyHostsApi.update(host!.id, data),
		onSuccess: () => {
			toast.success('Proxy host updated');
			queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.message || 'Failed to update proxy host');
		},
	});

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		const domains = domainInput
			.split('\n')
			.map((d) => d.trim())
			.filter((d) => d.length > 0);

		// Build headers from managed headers (common headers with checkboxes)
		const allHeadersUp: Record<string, string> = {};
		
		// Add enabled managed headers
		Object.entries(managedHeadersUp).forEach(([name, config]) => {
			if (config.enabled && config.value) {
				allHeadersUp[name] = config.value;
			}
		});

		// Parse and add custom headers from text area
		if (customHeadersUpText.trim()) {
			customHeadersUpText.split('\n').forEach((line) => {
				const trimmed = line.trim();
				if (trimmed && trimmed.includes(':')) {
					const [key, ...valueParts] = trimmed.split(':');
					const value = valueParts.join(':').trim();
					if (key && value) {
						allHeadersUp[key.trim()] = value;
					}
				}
			});
		}

		const allHeadersDown: Record<string, string> = {};
		
		// Add enabled managed headers down
		Object.entries(managedHeadersDown).forEach(([name, config]) => {
			if (config.enabled && config.value) {
				allHeadersDown[name] = config.value;
			}
		});

		// Parse and add custom headers down from text area
		if (customHeadersDownText.trim()) {
			customHeadersDownText.split('\n').forEach((line) => {
				const trimmed = line.trim();
				if (trimmed && trimmed.includes(':')) {
					const [key, ...valueParts] = trimmed.split(':');
					const value = valueParts.join(':').trim();
					if (key && value) {
						allHeadersDown[key.trim()] = value;
					}
				}
			});
		}

		const data: CreateProxyHostDto = {
			...formData,
			domain_names: domains,
			basic_auth_user_ids: formData.basic_auth_user_ids && formData.basic_auth_user_ids.length > 0 
				? formData.basic_auth_user_ids 
				: undefined,
			custom_headers_up: Object.keys(allHeadersUp).length > 0 ? allHeadersUp : undefined,
			custom_headers_down: Object.keys(allHeadersDown).length > 0 ? allHeadersDown : undefined,
		};

		if (host) {
			updateMutation.mutate(data);
		} else {
			createMutation.mutate(data);
		}
	};

	const isLoading = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog modal-lg">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">
							{host ? 'Edit Proxy Host' : 'Add Proxy Host'}
						</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							disabled={isLoading}
						></button>
					</div>
					<form onSubmit={handleSubmit}>
						<div className="modal-body">
							<div className="mb-3">
								<label className="form-label required">Domain Names</label>
								<textarea
									className="form-control"
									rows={3}
									value={domainInput}
									onChange={(e) => setDomainInput(e.target.value)}
									placeholder="example.com&#10;www.example.com"
									required
									disabled={isLoading}
								/>
								<small className="form-hint">One domain per line</small>
							</div>

							<div className="row">
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label required">Forward Host</label>
										<input
											type="text"
											className="form-control"
											value={formData.forward_host}
											onChange={(e) =>
												setFormData({ ...formData, forward_host: e.target.value })
											}
											placeholder="192.168.1.100"
											required
											disabled={isLoading}
										/>
									</div>
								</div>
								<div className="col-md-3">
									<div className="mb-3">
										<label className="form-label required">Port</label>
										<input
											type="number"
											className="form-control"
											value={formData.forward_port}
											onChange={(e) =>
												setFormData({
													...formData,
													forward_port: parseInt(e.target.value),
												})
											}
											min="1"
											max="65535"
											required
											disabled={isLoading}
										/>
									</div>
								</div>
								<div className="col-md-3">
									<div className="mb-3">
										<label className="form-label">Scheme</label>
										<select
											className="form-select"
											value={formData.forward_scheme}
											onChange={(e) =>
												setFormData({
													...formData,
													forward_scheme: e.target.value as 'http' | 'https',
												})
											}
											disabled={isLoading}
										>
											<option value="http">HTTP</option>
											<option value="https">HTTPS</option>
										</select>
									</div>
								</div>
							</div>

							<div className="row">
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-check form-switch">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.websockets_enabled}
												onChange={(e) =>
													setFormData({
														...formData,
														websockets_enabled: e.target.checked,
													})
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">WebSocket Support</span>
										</label>
									</div>
									<div className="mb-3">
										<label className="form-label">HTTP Protocol Versions</label>
										<div className="form-check">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.http_h1_enabled ?? true}
												onChange={(e) =>
													setFormData({
														...formData,
														http_h1_enabled: e.target.checked,
													})
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">HTTP/1.1 (h1)</span>
										</div>
										<div className="form-check">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.http_h2_enabled ?? true}
												onChange={(e) =>
													setFormData({
														...formData,
														http_h2_enabled: e.target.checked,
													})
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">HTTP/2 (h2)</span>
										</div>
										<div className="form-check">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.http_h3_enabled ?? false}
												onChange={(e) =>
													setFormData({
														...formData,
														http_h3_enabled: e.target.checked,
													})
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">HTTP/3 (h3)</span>
										</div>
										<small className="form-hint text-muted">
											Default: h1 and h2 enabled (uses import noh3). Enable h3 to use protocols directive.
										</small>
									</div>
									<div className="mb-3">
										<label className="form-check form-switch">
											<input
												className="form-check-input"
												type="checkbox"
												checked={basicAuthEnabled}
												onChange={(e) => {
													const enabled = e.target.checked;
													setBasicAuthEnabled(enabled);
													if (enabled) {
														// Enable auth - keep existing users or start with empty array
														setFormData({
															...formData,
															basic_auth_user_ids: Array.isArray(formData.basic_auth_user_ids) ? formData.basic_auth_user_ids : [],
														});
													} else {
														// Disable auth - clear all users
														setFormData({
															...formData,
															basic_auth_user_ids: undefined,
														});
													}
												}}
												disabled={isLoading}
											/>
											<span className="form-check-label">Enable Basic Auth</span>
										</label>
										{basicAuthEnabled && (
											<div className="mt-3">
												<label className="form-label">Select Users</label>
												<small className="form-hint text-muted d-block mb-2">
													Choose which users can access this proxy host
												</small>
												{allUsers && allUsers.length > 0 ? (
													<div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: '0.375rem', padding: '0.5rem' }}>
														{allUsers
															.filter((u) => !u.is_disabled)
															.map((user) => (
																<div key={user.id} className="form-check">
																	<input
																		className="form-check-input"
																		type="checkbox"
																		id={`basic-auth-user-${user.id}`}
																		checked={(Array.isArray(formData.basic_auth_user_ids) ? formData.basic_auth_user_ids : []).includes(user.id)}
																		onChange={(e) => {
																			const currentIds = Array.isArray(formData.basic_auth_user_ids) ? formData.basic_auth_user_ids : [];
																			if (e.target.checked) {
																				setFormData({
																					...formData,
																					basic_auth_user_ids: [...currentIds, user.id],
																				});
																			} else {
																				const newIds = currentIds.filter((id) => id !== user.id);
																				setFormData({
																					...formData,
																					basic_auth_user_ids: newIds,
																				});
																			}
																		}}
																		disabled={isLoading}
																	/>
																	<label
																		className="form-check-label"
																		htmlFor={`basic-auth-user-${user.id}`}
																	>
																		{user.email} {user.name && `(${user.name})`}
																	</label>
																</div>
															))}
													</div>
												) : (
													<p className="text-muted small">No users available. Create users in User Management first.</p>
												)}
											</div>
										)}
									</div>
								</div>
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-check form-switch">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.enabled}
												onChange={(e) =>
													setFormData({ ...formData, enabled: e.target.checked })
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">Enabled</span>
										</label>
									</div>
								</div>
							</div>

							<div className="mb-3">
								<label className="form-check form-switch">
									<input
										className="form-check-input"
										type="checkbox"
										checked={formData.tls_insecure_skip_verify}
										onChange={(e) =>
											setFormData({
												...formData,
												tls_insecure_skip_verify: e.target.checked,
											})
										}
										disabled={isLoading}
									/>
									<span className="form-check-label">
										Skip TLS certificate verification (for self-signed certs)
									</span>
								</label>
								<small className="form-hint text-muted d-block">
									Adds <code>transport http {`{`} tls_insecure_skip_verify {`}`}</code> to the reverse_proxy block
								</small>
							</div>

							{/* Advanced Options Toggle */}
							<div className="mb-3">
								<button
									type="button"
									className="btn btn-sm btn-outline-secondary"
									onClick={() => setShowAdvanced(!showAdvanced)}
								>
									{showAdvanced ? 'Hide' : 'Show'} Advanced Options
								</button>
							</div>

							{/* Advanced Options */}
							{showAdvanced && (
								<div className="border-top pt-3 mt-3">
									<h6 className="mb-3">Advanced Options</h6>

									{/* Custom Headers Up */}
									<div className="mb-3">
										<label className="form-label">
											Custom Headers (Upstream)
											<span 
												className="ms-1" 
												title="Headers sent to the upstream server. Use Caddy placeholders like {host}, {remote_host}, {>Header-Name} for dynamic values. Click for documentation."
												style={{ cursor: 'help' }}
											>
												<a 
													href="https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers" 
													target="_blank" 
													rel="noopener noreferrer"
													onClick={(e) => e.stopPropagation()}
													style={{ textDecoration: 'none', color: 'inherit' }}
												>
													<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-info-circle" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
														<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
														<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
														<path d="M12 9h.01" />
														<path d="M11 12h1v4h1" />
													</svg>
												</a>
											</span>
										</label>
										
										{/* Common Headers with Checkboxes */}
										<div className="card mb-2">
											<div className="card-body">
												<small className="text-muted d-block mb-2">Common Headers:</small>
												{COMMON_HEADERS_UP.map((header) => {
													const config = managedHeadersUp[header.name] || { value: header.defaultValue, enabled: false };
													return (
														<div key={header.name} className="mb-2 d-flex align-items-center gap-2 flex-wrap">
															<label className="form-check form-switch mb-0">
																<input
																	type="checkbox"
																	className="form-check-input"
																	checked={config.enabled}
																	onChange={(e) => {
																		setManagedHeadersUp({
																			...managedHeadersUp,
																			[header.name]: { ...config, enabled: e.target.checked }
																		});
																	}}
																	disabled={isLoading}
																/>
																<span className="form-check-label">
																	{header.name}
																	{header.tooltip && (
																		<a 
																			href={header.docUrl || 'https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers'} 
																			target="_blank" 
																			rel="noopener noreferrer"
																			onClick={(e) => e.stopPropagation()}
																			className="ms-1"
																			title={header.tooltip}
																			style={{ textDecoration: 'none', color: 'inherit' }}
																		>
																			<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-info-circle" width="14" height="14" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle' }}>
																				<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																				<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
																				<path d="M12 9h.01" />
																				<path d="M11 12h1v4h1" />
																			</svg>
																		</a>
																	)}
																</span>
															</label>
															{config.enabled && (
																<>
																	{header.options.length > 0 ? (
																		<select
																			className="form-select form-select-sm"
																			style={{ width: 'auto', minWidth: '200px' }}
																			value={config.value}
																			onChange={(e) => {
																				setManagedHeadersUp({
																					...managedHeadersUp,
																					[header.name]: { ...config, value: e.target.value }
																				});
																			}}
																			disabled={isLoading}
																		>
																			{header.options.map(opt => (
																				<option key={opt} value={opt}>{opt}</option>
																			))}
																		</select>
																	) : (
																		<input
																			type="text"
																			className="form-control form-control-sm"
																			style={{ width: 'auto', minWidth: '200px' }}
																			value={config.value}
																			onChange={(e) => {
																				setManagedHeadersUp({
																					...managedHeadersUp,
																					[header.name]: { ...config, value: e.target.value }
																				});
																			}}
																			placeholder="Enter value"
																			disabled={isLoading}
																		/>
																	)}
																	<button
																		type="button"
																		className="btn btn-sm btn-outline-danger"
																		onClick={() => {
																			setManagedHeadersUp({
																				...managedHeadersUp,
																				[header.name]: { ...config, enabled: false }
																			});
																		}}
																		disabled={isLoading}
																		title="Remove header"
																	>
																		<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
																			<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																			<path d="M4 7l16 0" />
																			<path d="M10 11l0 6" />
																			<path d="M14 11l0 6" />
																			<path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
																			<path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
																		</svg>
																	</button>
																</>
															)}
															{header.note && (
																<small className="text-muted ms-2">({header.note})</small>
															)}
														</div>
													);
												})}
											</div>
										</div>

										{/* Custom Headers Text Area */}
										<div>
											<label className="form-label small">Additional Custom Headers:</label>
											<textarea
												className="form-control font-monospace"
												rows={3}
												value={customHeadersUpText}
												onChange={(e) => setCustomHeadersUpText(e.target.value)}
												placeholder="X-Custom-Header: value&#10;Authorization: Bearer token"
												disabled={isLoading}
											/>
											<small className="form-hint text-muted d-block">
												One header per line in format: <code>Header-Name: value</code>
											</small>
										</div>
									</div>

									{/* Custom Headers Down */}
									<div className="mb-3">
										<label className="form-label">
											Custom Headers (Downstream)
											<span 
												className="ms-1" 
												title="Headers sent to the client. Use Caddy placeholders like {host}, {remote_host} for dynamic values. Click for documentation."
												style={{ cursor: 'help' }}
											>
												<a 
													href="https://caddyserver.com/docs/caddyfile/directives/header" 
													target="_blank" 
													rel="noopener noreferrer"
													onClick={(e) => e.stopPropagation()}
													style={{ textDecoration: 'none', color: 'inherit' }}
												>
													<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-info-circle" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
														<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
														<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
														<path d="M12 9h.01" />
														<path d="M11 12h1v4h1" />
													</svg>
												</a>
											</span>
										</label>
										
										{/* Common Headers with Checkboxes */}
										<div className="card mb-2">
											<div className="card-body">
												<small className="text-muted d-block mb-2">Common Headers:</small>
												{COMMON_HEADERS_DOWN.map((header) => {
													const config = managedHeadersDown[header.name] || { value: header.defaultValue, enabled: false };
													return (
														<div key={header.name} className="mb-2 d-flex align-items-center gap-2">
															<label className="form-check form-switch mb-0">
																<input
																	type="checkbox"
																	className="form-check-input"
																	checked={config.enabled}
																	onChange={(e) => {
																		setManagedHeadersDown({
																			...managedHeadersDown,
																			[header.name]: { ...config, enabled: e.target.checked }
																		});
																	}}
																	disabled={isLoading}
																/>
																<span className="form-check-label">
																	{header.name}
																	{header.tooltip && (
																		<a 
																			href={header.docUrl || 'https://caddyserver.com/docs/caddyfile/directives/header'} 
																			target="_blank" 
																			rel="noopener noreferrer"
																			onClick={(e) => e.stopPropagation()}
																			className="ms-1"
																			title={header.tooltip}
																			style={{ textDecoration: 'none', color: 'inherit' }}
																		>
																			<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-info-circle" width="14" height="14" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle' }}>
																				<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																				<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
																				<path d="M12 9h.01" />
																				<path d="M11 12h1v4h1" />
																			</svg>
																		</a>
																	)}
																</span>
															</label>
															{config.enabled && (
																<>
																	{header.options.length > 0 ? (
																		<select
																			className="form-select form-select-sm"
																			style={{ width: 'auto', minWidth: '200px' }}
																			value={config.value}
																			onChange={(e) => {
																				setManagedHeadersDown({
																					...managedHeadersDown,
																					[header.name]: { ...config, value: e.target.value }
																				});
																			}}
																			disabled={isLoading}
																		>
																			{header.options.map(opt => (
																				<option key={opt} value={opt}>{opt}</option>
																			))}
																		</select>
																	) : (
																		<input
																			type="text"
																			className="form-control form-control-sm"
																			style={{ width: 'auto', minWidth: '200px' }}
																			value={config.value}
																			onChange={(e) => {
																				setManagedHeadersDown({
																					...managedHeadersDown,
																					[header.name]: { ...config, value: e.target.value }
																				});
																			}}
																			placeholder="Enter value"
																			disabled={isLoading}
																		/>
																	)}
																	<button
																		type="button"
																		className="btn btn-sm btn-outline-danger"
																		onClick={() => {
																			setManagedHeadersDown({
																				...managedHeadersDown,
																				[header.name]: { ...config, enabled: false }
																			});
																		}}
																		disabled={isLoading}
																		title="Remove header"
																	>
																		<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
																			<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																			<path d="M4 7l16 0" />
																			<path d="M10 11l0 6" />
																			<path d="M14 11l0 6" />
																			<path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
																			<path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
																		</svg>
																	</button>
																</>
															)}
														</div>
													);
												})}
											</div>
										</div>

										{/* Custom Headers Text Area */}
										<div>
											<label className="form-label small">Additional Custom Headers:</label>
											<textarea
												className="form-control font-monospace"
												rows={3}
												value={customHeadersDownText}
												onChange={(e) => setCustomHeadersDownText(e.target.value)}
												placeholder="X-Custom-Header: value&#10;Cache-Control: no-cache"
												disabled={isLoading}
											/>
											<small className="form-hint text-muted d-block">
												One header per line in format: <code>Header-Name: value</code>
											</small>
										</div>
									</div>

									{/* Health Checks */}
									<div className="row">
										<div className="col-md-6">
											<div className="mb-3">
												<label className="form-label">Health Check Path</label>
												<input
													type="text"
													className="form-control"
													value={formData.health_check_path || ''}
													onChange={(e) =>
														setFormData({ ...formData, health_check_path: e.target.value || undefined })
													}
													placeholder="/health"
													disabled={isLoading}
												/>
												<small className="form-hint text-muted d-block">
													Path to check for upstream health
												</small>
											</div>
										</div>
										<div className="col-md-3">
											<div className="mb-3">
												<label className="form-label">Health Check Interval (ms)</label>
												<input
													type="number"
													className="form-control"
													value={formData.health_check_interval || 30000}
													onChange={(e) =>
														setFormData({ ...formData, health_check_interval: parseInt(e.target.value) || undefined })
													}
													disabled={isLoading}
												/>
											</div>
										</div>
										<div className="col-md-3">
											<div className="mb-3">
												<label className="form-label">Health Check Timeout (ms)</label>
												<input
													type="number"
													className="form-control"
													value={formData.health_check_timeout || 5000}
													onChange={(e) =>
														setFormData({ ...formData, health_check_timeout: parseInt(e.target.value) || undefined })
													}
													disabled={isLoading}
												/>
											</div>
										</div>
									</div>

									{/* Timeouts */}
									<div className="row">
										<div className="col-md-4">
											<div className="mb-3">
												<label className="form-label">Dial Timeout (ms)</label>
												<input
													type="number"
													className="form-control"
													value={formData.timeout_dial || ''}
													onChange={(e) =>
														setFormData({ ...formData, timeout_dial: parseInt(e.target.value) || undefined })
													}
													placeholder="30000"
													disabled={isLoading}
												/>
											</div>
										</div>
										<div className="col-md-4">
											<div className="mb-3">
												<label className="form-label">Read Timeout (ms)</label>
												<input
													type="number"
													className="form-control"
													value={formData.timeout_read || ''}
													onChange={(e) =>
														setFormData({ ...formData, timeout_read: parseInt(e.target.value) || undefined })
													}
													placeholder="30000"
													disabled={isLoading}
												/>
											</div>
										</div>
										<div className="col-md-4">
											<div className="mb-3">
												<label className="form-label">Write Timeout (ms)</label>
												<input
													type="number"
													className="form-control"
													value={formData.timeout_write || ''}
													onChange={(e) =>
														setFormData({ ...formData, timeout_write: parseInt(e.target.value) || undefined })
													}
													placeholder="30000"
													disabled={isLoading}
												/>
											</div>
										</div>
									</div>
								</div>
							)}
						</div>
						<div className="modal-footer">
							<button
								type="button"
								className="btn btn-secondary"
								onClick={onClose}
								disabled={isLoading}
							>
								Cancel
							</button>
							<button type="submit" className="btn btn-primary" disabled={isLoading}>
								{isLoading ? (
									<>
										<span className="spinner-border spinner-border-sm me-2" />
										Saving...
									</>
								) : host ? (
									'Update'
								) : (
									'Create'
								)}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	);
}

