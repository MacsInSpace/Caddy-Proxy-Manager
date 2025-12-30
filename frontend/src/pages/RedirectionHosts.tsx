import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { redirectionHostsApi, RedirectionHost, CreateRedirectionHostDto } from '../api/redirectionHosts';
import { toast } from 'react-toastify';

export default function RedirectionHosts() {
	const [showModal, setShowModal] = useState(false);
	const [editingHost, setEditingHost] = useState<RedirectionHost | null>(null);
	const queryClient = useQueryClient();

	const { data: hosts, isLoading } = useQuery({
		queryKey: ['redirectionHosts'],
		queryFn: async () => {
			const response = await redirectionHostsApi.getAll();
			return response.data || [];
		},
	});

	const deleteMutation = useMutation({
		mutationFn: (id: number) => redirectionHostsApi.delete(id),
		onSuccess: () => {
			toast.success('Redirection host deleted successfully');
			queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to delete redirection host');
		},
	});

	const toggleMutation = useMutation({
		mutationFn: (id: number) => redirectionHostsApi.toggle(id),
		onSuccess: () => {
			toast.success('Redirection host status updated');
			queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to update redirection host');
		},
	});

	const handleDelete = (id: number) => {
		if (window.confirm('Are you sure you want to delete this redirection host?')) {
			deleteMutation.mutate(id);
		}
	};

	const handleToggle = (id: number) => {
		toggleMutation.mutate(id);
	};

	const handleEdit = (host: RedirectionHost) => {
		setEditingHost(host);
		setShowModal(true);
	};

	const handleNew = () => {
		setEditingHost(null);
		setShowModal(true);
	};

	if (showModal) {
		return (
			<RedirectionHostModal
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
						<h2 className="page-title">Redirection Hosts</h2>
						<div className="text-muted mt-1">Manage HTTP redirects and URL rewrites</div>
					</div>
					<div className="col-auto ms-auto">
						<button className="btn btn-primary" onClick={handleNew}>
							<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
								<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
								<path d="M12 5v14" />
								<path d="M5 12h14" />
							</svg>
							Add Redirection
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
										<th>Redirect To</th>
										<th>Type</th>
										<th>Preserve Path</th>
										<th>Status</th>
										<th className="w-1">Actions</th>
									</tr>
								</thead>
								<tbody>
									{isLoading ? (
										<tr>
											<td colSpan={6} className="text-center py-4">
												<div className="spinner-border spinner-border-sm" role="status">
													<span className="visually-hidden">Loading...</span>
												</div>
											</td>
										</tr>
									) : hosts && hosts.length > 0 ? (
										hosts.map((host) => {
											// Parse domain_names - could be string (JSON) or array
											let domains: string[] = [];
											if (Array.isArray(host.domain_names)) {
												domains = host.domain_names;
											} else if (typeof host.domain_names === 'string') {
												try {
													domains = JSON.parse(host.domain_names);
												} catch {
													domains = [host.domain_names];
												}
											}

											return (
												<tr key={host.id}>
													<td>
														<div className="d-flex flex-wrap gap-1">
															{domains.map((domain, idx) => (
																<span key={idx} className="badge bg-blue text-white">
																	{domain}
																</span>
															))}
														</div>
													</td>
													<td>
														<code className="text-break">{host.redirect_to}</code>
													</td>
													<td>
														<span className="badge bg-info text-white">
															{host.redirect_type}
														</span>
													</td>
													<td>
														{host.preserve_path ? (
															<span className="badge bg-success text-white">Yes</span>
														) : (
															<span className="badge bg-secondary text-white">No</span>
														)}
													</td>
													<td>
														<label className="form-check form-switch">
															<input
																className="form-check-input"
																type="checkbox"
																checked={host.enabled}
																onChange={() => handleToggle(host.id)}
																disabled={toggleMutation.isPending}
															/>
															<span className="form-check-label">
																{host.enabled ? 'Enabled' : 'Disabled'}
															</span>
														</label>
													</td>
													<td>
														<div className="btn-list flex-nowrap">
															<button
																className="btn btn-sm"
																onClick={() => handleEdit(host)}
																title="Edit"
															>
																<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-edit" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
																	<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																	<path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" />
																	<path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415z" />
																	<path d="M16 5l3 3" />
																</svg>
															</button>
															<button
																className="btn btn-sm btn-danger"
																onClick={() => handleDelete(host.id)}
																disabled={deleteMutation.isPending}
																title="Delete"
															>
																<svg xmlns="http://www.w3.org/2000/svg" className="icon icon-tabler icon-tabler-trash" width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
																	<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																	<path d="M4 7l16 0" />
																	<path d="M10 11l0 6" />
																	<path d="M14 11l0 6" />
																	<path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
																	<path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
																</svg>
															</button>
														</div>
													</td>
												</tr>
											);
										})
									) : (
										<tr>
											<td colSpan={6} className="text-center text-muted py-4">
												<div className="empty">
													<div className="empty-img">
														<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="128" height="128" viewBox="0 0 24 24" strokeWidth="1" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
															<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
															<path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
															<path d="M12 8l0 4" />
															<path d="M12 16l.01 0" />
														</svg>
													</div>
													<p className="empty-title">No redirection hosts</p>
													<p className="empty-subtitle text-muted">
														Get started by creating a new redirection host.
													</p>
													<div className="empty-action">
														<button className="btn btn-primary" onClick={handleNew}>
															<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
																<path stroke="none" d="M0 0h24v24H0z" fill="none"/>
																<path d="M12 5v14" />
																<path d="M5 12h14" />
															</svg>
															Create redirection host
														</button>
													</div>
												</div>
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

function RedirectionHostModal({
	host,
	onClose,
}: {
	host: RedirectionHost | null;
	onClose: () => void;
}) {
	// Parse domain_names for editing
	const getInitialDomains = (): string => {
		if (!host) return '';
		if (Array.isArray(host.domain_names)) {
			return host.domain_names.join('\n');
		}
		if (typeof host.domain_names === 'string') {
			try {
				const parsed = JSON.parse(host.domain_names);
				return Array.isArray(parsed) ? parsed.join('\n') : host.domain_names;
			} catch {
				return host.domain_names;
			}
		}
		return '';
	};

	const [domainInput, setDomainInput] = useState(getInitialDomains());
	const [formData, setFormData] = useState<CreateRedirectionHostDto>({
		domain_names: host?.domain_names || [],
		redirect_to: host?.redirect_to || '',
		redirect_type: host?.redirect_type || 301,
		preserve_path: host?.preserve_path ?? true,
		enabled: host?.enabled ?? true,
	});
	const queryClient = useQueryClient();

	const createMutation = useMutation({
		mutationFn: (data: CreateRedirectionHostDto) => redirectionHostsApi.create(data),
		onSuccess: () => {
			toast.success('Redirection host created successfully');
			queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to create redirection host');
		},
	});

	const updateMutation = useMutation({
		mutationFn: (data: Partial<CreateRedirectionHostDto>) =>
			redirectionHostsApi.update(host!.id, data),
		onSuccess: () => {
			toast.success('Redirection host updated successfully');
			queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to update redirection host');
		},
	});

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		
		// Parse domain names from textarea (one per line)
		const domains = domainInput
			.split('\n')
			.map((d) => d.trim())
			.filter((d) => d.length > 0);

		if (domains.length === 0) {
			toast.error('Please enter at least one domain name');
			return;
		}

		const data: CreateRedirectionHostDto = {
			...formData,
			domain_names: domains,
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
			<div className="modal-dialog modal-lg modal-dialog-scrollable">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">
							{host ? 'Edit Redirection Host' : 'Add Redirection Host'}
						</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							disabled={isLoading}
							aria-label="Close"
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
									placeholder="example.com&#10;www.example.com&#10;*.example.com"
									required
									disabled={isLoading}
								/>
								<small className="form-hint">Enter one domain per line. Wildcards are supported (e.g., *.example.com)</small>
							</div>

							<div className="mb-3">
								<label className="form-label required">Redirect To</label>
								<input
									type="url"
									className="form-control"
									value={formData.redirect_to}
									onChange={(e) =>
										setFormData({ ...formData, redirect_to: e.target.value })
									}
									placeholder="https://example.com or http://192.168.1.100:8080"
									required
									disabled={isLoading}
								/>
								<small className="form-hint">The destination URL for the redirect</small>
							</div>

							<div className="row">
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label">Redirect Type</label>
										<select
											className="form-select"
											value={formData.redirect_type}
											onChange={(e) =>
												setFormData({
													...formData,
													redirect_type: parseInt(e.target.value) as 301 | 302 | 307 | 308,
												})
											}
											disabled={isLoading}
										>
											<option value="301">301 - Permanent Redirect</option>
											<option value="302">302 - Temporary Redirect</option>
											<option value="307">307 - Temporary (Preserve Method)</option>
											<option value="308">308 - Permanent (Preserve Method)</option>
										</select>
										<small className="form-hint">HTTP status code for the redirect</small>
									</div>
								</div>
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-check form-switch mt-4">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.preserve_path}
												onChange={(e) =>
													setFormData({ ...formData, preserve_path: e.target.checked })
												}
												disabled={isLoading}
											/>
											<span className="form-check-label">Preserve Path</span>
										</label>
										<small className="form-hint d-block">If enabled, the original path will be appended to the redirect URL</small>
									</div>
								</div>
							</div>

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
								<small className="form-hint">Disabled redirections will not be active in Caddy</small>
							</div>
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
										<span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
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
