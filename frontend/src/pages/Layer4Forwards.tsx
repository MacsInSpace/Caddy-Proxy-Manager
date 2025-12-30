import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { layer4ForwardsApi, Layer4Forward, CreateLayer4ForwardDto } from '../api/layer4Forwards';
import { caddyApi } from '../api/caddy';
import { toast } from 'react-toastify';

export default function Layer4Forwards() {
	const [showModal, setShowModal] = useState(false);
	const [editingForward, setEditingForward] = useState<Layer4Forward | null>(null);
	const queryClient = useQueryClient();

	const { data: forwards, isLoading } = useQuery({
		queryKey: ['layer4Forwards'],
		queryFn: async () => {
			const response = await layer4ForwardsApi.getAll();
			return response.data || [];
		},
	});

	const { data: layer4Support, isLoading: layer4SupportLoading } = useQuery({
		queryKey: ['layer4Support'],
		queryFn: async () => {
			const response = await caddyApi.getLayer4Support();
			// The backend returns { success: true, hasSupport: true, version: "2.10", ... }
			// The API client's request method returns the JSON directly from response.json()
			// So response is already { success: true, hasSupport: true, ... }
			// We don't need to unwrap it
			return response as any;
		},
	});

	const deleteMutation = useMutation({
		mutationFn: (id: number) => layer4ForwardsApi.delete(id),
		onSuccess: () => {
			toast.success('Layer 4 forward deleted successfully');
			queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to delete Layer 4 forward');
		},
	});

	const toggleMutation = useMutation({
		mutationFn: (id: number) => layer4ForwardsApi.toggle(id),
		onSuccess: () => {
			toast.success('Layer 4 forward status updated');
			queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to update Layer 4 forward');
		},
	});

	const handleDelete = (id: number) => {
		if (window.confirm('Are you sure you want to delete this Layer 4 forward?')) {
			deleteMutation.mutate(id);
		}
	};

	const handleToggle = (id: number) => {
		toggleMutation.mutate(id);
	};

	const handleEdit = (forward: Layer4Forward) => {
		setEditingForward(forward);
		setShowModal(true);
	};

	const handleNew = () => {
		setEditingForward(null);
		setShowModal(true);
	};

	if (showModal) {
		return (
			<Layer4ForwardModal
				forward={editingForward}
				onClose={() => {
					setShowModal(false);
					setEditingForward(null);
				}}
			/>
		);
	}

	return (
		<div className="page-header d-print-none">
			<div className="container-xl">
				<div className="row g-2 align-items-center">
					<div className="col">
						<h2 className="page-title">Layer 4 Forwards</h2>
						<div className="text-muted mt-1">TCP/UDP port forwarding (e.g., SMTP, IMAP, POP3)</div>
					</div>
					<div className="col-auto ms-auto">
						<button className="btn btn-primary" onClick={handleNew}>
							<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 5l0 14" /><path d="M5 12l14 0" /></svg>
							Add Forward
						</button>
					</div>
				</div>
			</div>
			<div className="page-body">
				<div className="container-xl">
					{/* Debug info */}
					{layer4SupportLoading && (
						<div className="alert alert-secondary mb-3">
							Checking Layer 4 support...
						</div>
					)}
					{!layer4SupportLoading && layer4Support && (
						<div className="alert alert-secondary mb-3" style={{ fontSize: '0.8em' }}>
							Debug: hasSupport={String(layer4Support.hasSupport)}, version={layer4Support.version || 'null'}, loading={String(layer4SupportLoading)}
						</div>
					)}
					{/* Layer 4 Support Warning */}
					{!layer4SupportLoading && layer4Support && !layer4Support.hasSupport && (
						<div className="alert alert-warning alert-dismissible mb-3" role="alert">
							<div className="d-flex">
								<div>
									<svg xmlns="http://www.w3.org/2000/svg" className="icon alert-icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z" /><path d="M12 16h.01" /></svg>
								</div>
								<div className="flex-fill">
									<h4 className="alert-title">Layer 4 Support Not Detected</h4>
									<div className="text-muted">
										<p className="mb-2">
											Layer 4 (TCP/UDP) forwarding requires Caddy v2.4+ with the <code>layer4</code> module enabled.
										</p>
										{layer4Support.version && (
											<p className="mb-2">
												<strong>Detected Caddy version:</strong> {layer4Support.version}
												{layer4Support.versionSupports ? (
													<span className="badge bg-success text-white ms-2">Version OK</span>
												) : (
													<span className="badge bg-danger text-white ms-2">Version too old</span>
												)}
											</p>
										)}
										<p className="mb-2">
											To enable Layer 4 support:
										</p>
										<ul className="mb-2">
											<li>Install Caddy with Layer 4 module: <code>xcaddy build --with github.com/caddyserver/layer4</code></li>
											<li>Or use a Caddy build that includes Layer 4 support</li>
										</ul>
										<p className="mb-0">
											<a href="https://caddyserver.com/docs/modules/layer4" target="_blank" rel="noopener noreferrer" className="alert-link">
												View Layer 4 documentation →
											</a>
										</p>
									</div>
								</div>
							</div>
						</div>
					)}
					{!layer4SupportLoading && layer4Support && layer4Support.hasSupport && (
						<div className="alert alert-info alert-dismissible mb-3" role="alert">
							<div className="d-flex">
								<div>
									<svg xmlns="http://www.w3.org/2000/svg" className="icon alert-icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M12 8v4" /><path d="M12 16h.01" /></svg>
								</div>
								<div className="flex-fill">
									<h4 className="alert-title">Layer 4 Support Enabled</h4>
									<div className="text-muted">
										<p className="mb-0">
											Layer 4 forwarding is available. You can create TCP/UDP port forwards below.
											<a href="https://caddyserver.com/docs/modules/layer4" target="_blank" rel="noopener noreferrer" className="alert-link ms-2">
												Learn more →
											</a>
										</p>
									</div>
								</div>
							</div>
						</div>
					)}
					<div className="card">
						<div className="table-responsive">
							<table className="table table-vcenter card-table">
								<thead>
									<tr>
										<th>Name</th>
										<th>Listen Port</th>
										<th>Upstream</th>
										<th>Protocol</th>
										<th>Status</th>
										<th className="w-1">Actions</th>
									</tr>
								</thead>
								<tbody>
									{isLoading ? (
										<tr>
											<td colSpan={6} className="text-center py-4">
												<div className="spinner-border" role="status">
													<span className="visually-hidden">Loading...</span>
												</div>
											</td>
										</tr>
									) : forwards && forwards.length > 0 ? (
										forwards.map((forward) => (
											<tr key={forward.id}>
												<td>
													<div>
														<div className="fw-bold">{forward.name}</div>
														{forward.description && (
															<small className="text-muted">{forward.description}</small>
														)}
													</div>
												</td>
												<td>
													<span className="badge bg-blue text-white">
														{forward.listen_port}
													</span>
												</td>
												<td>
													<code>{forward.upstream_host}:{forward.upstream_port}</code>
												</td>
												<td>
													<span className={`badge bg-${forward.protocol === 'tcp' ? 'blue' : 'purple'} text-white`}>
														{forward.protocol.toUpperCase()}
													</span>
												</td>
												<td>
													<label className="form-check form-switch m-0">
														<input
															className="form-check-input"
															type="checkbox"
															checked={forward.enabled}
															onChange={() => handleToggle(forward.id)}
															aria-label={`Toggle ${forward.name} status`}
														/>
														<span className="form-check-label">
															{forward.enabled ? 'Enabled' : 'Disabled'}
														</span>
													</label>
												</td>
												<td>
													<div className="btn-list flex-nowrap">
														<button
															className="btn btn-sm"
															onClick={() => handleEdit(forward)}
															aria-label={`Edit ${forward.name}`}
														>
															<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" /><path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.415v3h3l8.415 -8.415z" /><path d="M16 5l3 3" /></svg>
															Edit
														</button>
														<button
															className="btn btn-sm btn-danger"
															onClick={() => handleDelete(forward.id)}
															aria-label={`Delete ${forward.name}`}
														>
															<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 7l16 0" /><path d="M10 11l0 6" /><path d="M14 11l0 6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" /></svg>
															Delete
														</button>
													</div>
												</td>
											</tr>
										))
									) : (
										<tr>
											<td colSpan={6} className="text-center text-muted py-4">
												No Layer 4 forwards yet.{' '}
												<button className="btn btn-sm btn-link" onClick={handleNew}>
													Create one
												</button>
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

function Layer4ForwardModal({
	forward,
	onClose,
}: {
	forward: Layer4Forward | null;
	onClose: () => void;
}) {
	const [formData, setFormData] = useState<CreateLayer4ForwardDto>({
		listen_port: forward?.listen_port || 0,
		upstream_host: forward?.upstream_host || '',
		upstream_port: forward?.upstream_port || 0,
		protocol: forward?.protocol || 'tcp',
		name: forward?.name || '',
		description: forward?.description || '',
		enabled: forward?.enabled ?? true,
	});
	const queryClient = useQueryClient();

	const createMutation = useMutation({
		mutationFn: (data: CreateLayer4ForwardDto) => layer4ForwardsApi.create(data),
		onSuccess: () => {
			toast.success('Layer 4 forward created successfully');
			queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to create Layer 4 forward');
		},
	});

	const updateMutation = useMutation({
		mutationFn: (data: Partial<CreateLayer4ForwardDto>) =>
			layer4ForwardsApi.update(forward!.id, data),
		onSuccess: () => {
			toast.success('Layer 4 forward updated successfully');
			queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to update Layer 4 forward');
		},
	});

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();

		if (formData.listen_port < 1 || formData.listen_port > 65535) {
			toast.error('Listen port must be between 1 and 65535');
			return;
		}

		if (formData.upstream_port < 1 || formData.upstream_port > 65535) {
			toast.error('Upstream port must be between 1 and 65535');
			return;
		}

		if (!formData.name.trim()) {
			toast.error('Name is required');
			return;
		}

		if (!formData.upstream_host.trim()) {
			toast.error('Upstream host is required');
			return;
		}

		if (forward) {
			updateMutation.mutate(formData);
		} else {
			createMutation.mutate(formData);
		}
	};

	const isLoading = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="modal modal-blur show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog modal-lg modal-dialog-centered" role="document">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">
							{forward ? 'Edit Layer 4 Forward' : 'Add Layer 4 Forward'}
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
								<label className="form-label required" htmlFor="name">Name</label>
								<input
									id="name"
									type="text"
									className="form-control"
									value={formData.name}
									onChange={(e) => setFormData({ ...formData, name: e.target.value })}
									placeholder="SMTP"
									required
									disabled={isLoading}
								/>
								<small className="form-hint">Friendly name for this port forward (e.g., SMTP, IMAP, POP3)</small>
							</div>

							<div className="mb-3">
								<label className="form-label" htmlFor="description">Description</label>
								<input
									id="description"
									type="text"
									className="form-control"
									value={formData.description || ''}
									onChange={(e) => setFormData({ ...formData, description: e.target.value })}
									placeholder="Mail server SMTP port"
									disabled={isLoading}
								/>
							</div>

							<div className="row">
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label required" htmlFor="listen_port">Listen Port</label>
										<input
											id="listen_port"
											type="number"
											className="form-control"
											value={formData.listen_port || ''}
											onChange={(e) =>
												setFormData({ ...formData, listen_port: parseInt(e.target.value) || 0 })
											}
											placeholder="25"
											min="1"
											max="65535"
											required
											disabled={isLoading}
										/>
										<small className="form-hint">Port on this server to listen on</small>
									</div>
								</div>
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label" htmlFor="protocol">Protocol</label>
										<select
											id="protocol"
											className="form-select"
											value={formData.protocol}
											onChange={(e) =>
												setFormData({ ...formData, protocol: e.target.value as 'tcp' | 'udp' })
											}
											disabled={isLoading}
										>
											<option value="tcp">TCP</option>
											<option value="udp">UDP</option>
										</select>
									</div>
								</div>
							</div>

							<div className="row">
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label required" htmlFor="upstream_host">Upstream Host</label>
										<input
											id="upstream_host"
											type="text"
											className="form-control"
											value={formData.upstream_host}
											onChange={(e) => setFormData({ ...formData, upstream_host: e.target.value })}
											placeholder="10.0.0.25"
											required
											disabled={isLoading}
										/>
										<small className="form-hint">Target host IP address or hostname</small>
									</div>
								</div>
								<div className="col-md-6">
									<div className="mb-3">
										<label className="form-label required" htmlFor="upstream_port">Upstream Port</label>
										<input
											id="upstream_port"
											type="number"
											className="form-control"
											value={formData.upstream_port || ''}
											onChange={(e) =>
												setFormData({ ...formData, upstream_port: parseInt(e.target.value) || 0 })
											}
											placeholder="25"
											min="1"
											max="65535"
											required
											disabled={isLoading}
										/>
										<small className="form-hint">Target port on upstream host</small>
									</div>
								</div>
							</div>

							<div className="mb-3">
								<label className="form-check form-switch">
									<input
										className="form-check-input"
										type="checkbox"
										checked={formData.enabled}
										onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
										disabled={isLoading}
										aria-label="Enable or disable Layer 4 forward"
									/>
									<span className="form-check-label">Enabled</span>
								</label>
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
										<span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
										Saving...
									</>
								) : forward ? (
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

