import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { caddyApi, CaddyStatus, CaddyfileResponse, CaddyLogsResponse, LoggingSettings } from '../api/caddy';
import { toast } from 'react-toastify';

export default function CaddyManagement() {
	const [showCaddyfileModal, setShowCaddyfileModal] = useState(false);
	const [showLogsModal, setShowLogsModal] = useState(false);
	const [showImportModal, setShowImportModal] = useState(false);
	const [logType, setLogType] = useState<'access' | 'error' | 'journal'>('journal');
	const [logLines, setLogLines] = useState(100);
	const queryClient = useQueryClient();

	// Poll status every 5 seconds (for service control buttons)
	const { data: status } = useQuery({
		queryKey: ['caddyStatus'],
		queryFn: async () => {
			const response = await caddyApi.getStatus();
			return response.data || response;
		},
		refetchInterval: 5000,
	});

	const { data: caddyfile, isLoading: caddyfileLoading } = useQuery({
		queryKey: ['caddyfile'],
		queryFn: async () => {
			const response = await caddyApi.getCaddyfile();
			return response.data || response;
		},
		enabled: showCaddyfileModal,
	});

	const { data: logs, isLoading: logsLoading, refetch: refetchLogs } = useQuery({
		queryKey: ['caddyLogs', logType, logLines],
		queryFn: async () => {
			const response = await caddyApi.getLogs(logType, logLines);
			// Handle both wrapped and unwrapped responses
			if (response.data) {
				return response.data as CaddyLogsResponse;
			}
			return response as CaddyLogsResponse;
		},
		enabled: showLogsModal,
		refetchInterval: showLogsModal ? 5000 : false, // Auto-refresh logs every 5 seconds when modal is open
	});

	const startMutation = useMutation({
		mutationFn: () => caddyApi.start(),
		onSuccess: () => {
			toast.success('Caddy service started');
			queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to start Caddy');
		},
	});

	const stopMutation = useMutation({
		mutationFn: () => caddyApi.stop(),
		onSuccess: () => {
			toast.success('Caddy service stopped');
			queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to stop Caddy');
		},
	});

	const reloadMutation = useMutation({
		mutationFn: () => caddyApi.reload(),
		onSuccess: () => {
			toast.success('Caddy service reloaded');
			queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
		},
		onError: (error: any) => {
			const errorMessage = error.response?.data?.message || error.message || 'Failed to reload Caddy';
			// If it's a network error, the reload might have succeeded but we lost connection briefly
			if (errorMessage.includes('Network error') || errorMessage.includes('Cannot connect')) {
				toast.warning('Caddy reload initiated. Connection lost briefly (this is normal). The service should be back shortly.');
				setTimeout(() => {
					queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
				}, 2000);
			} else {
				toast.error(errorMessage);
			}
		},
	});

	const restartMutation = useMutation({
		mutationFn: () => caddyApi.restart(),
		onSuccess: () => {
			toast.success('Caddy service restart initiated. The service may be temporarily unavailable during restart.');
			// Wait a bit before checking status, as Caddy needs time to restart
			setTimeout(() => {
				queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
			}, 2000);
		},
		onError: (error: any) => {
			const errorMessage = error.response?.data?.message || error.message || 'Failed to restart Caddy';
			// If it's a network error, the restart might have succeeded but we lost connection
			if (errorMessage.includes('Network error') || errorMessage.includes('Cannot connect')) {
				toast.warning('Caddy restart initiated. Connection lost during restart (this is normal). The service should be back shortly.');
				// Still try to refresh status after a delay
				setTimeout(() => {
					queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
				}, 3000);
			} else {
				toast.error(errorMessage);
			}
		},
	});

	const validateMutation = useMutation({
		mutationFn: () => caddyApi.validate(),
		onSuccess: (response: any) => {
			if (response.data?.valid || response.valid) {
				toast.success('Caddyfile is valid');
			} else {
				toast.error(response.data?.message || response.message || 'Caddyfile validation failed');
			}
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Validation failed');
		},
	});

	const formatMutation = useMutation({
		mutationFn: () => caddyApi.format(),
		onSuccess: () => {
			toast.success('Caddyfile formatted successfully');
			queryClient.invalidateQueries({ queryKey: ['caddyfile'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to format Caddyfile');
		},
	});

	const regenerateMutation = useMutation({
		mutationFn: () => caddyApi.regenerate(),
		onSuccess: (response: any) => {
			if (response.data?.valid || response.valid) {
				toast.success('Caddyfile regenerated and reloaded');
			} else {
				toast.warning(response.data?.message || response.message || 'Caddyfile regenerated but validation failed');
			}
			queryClient.invalidateQueries({ queryKey: ['caddyfile'] });
			queryClient.invalidateQueries({ queryKey: ['caddyStatus'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to regenerate Caddyfile');
		},
	});

	const importMutation = useMutation({
		mutationFn: () => caddyApi.importCaddyfile(),
		onSuccess: (response: any) => {
			const data = response.data || response;
			if (data.success) {
				const imported = data.imported || { proxyHosts: 0, redirections: 0, layer4Forwards: 0 };
				const skipped = data.skipped || { proxyHosts: [], redirections: [], layer4Forwards: [] };
				const warnings = data.warnings || [];
				const errors = data.errors || [];
				
				// Build success message
				let message = `Import completed: ${imported.proxyHosts} proxy hosts, ${imported.redirections} redirections, ${imported.layer4Forwards} Layer 4 forwards`;
				
				// Add skipped items info
				const totalSkipped = skipped.proxyHosts.length + skipped.redirections.length + skipped.layer4Forwards.length;
				if (totalSkipped > 0) {
					message += `\nSkipped: ${skipped.proxyHosts.length} proxy hosts, ${skipped.redirections.length} redirections, ${skipped.layer4Forwards.length} Layer 4 forwards`;
				}
				
				// Show warnings
				if (warnings.length > 0) {
					console.warn('Import warnings:', warnings);
					warnings.forEach((warning: string) => toast.warning(warning));
				}
				
				// Show errors
				if (errors.length > 0) {
					console.error('Import errors:', errors);
					errors.forEach((error: string) => toast.error(error));
				}
				
				// Show detailed skipped items in console
				if (totalSkipped > 0) {
					console.info('Skipped items:', skipped);
					if (skipped.proxyHosts.length > 0) {
						skipped.proxyHosts.forEach((item: { domains: string; reason: string }) => {
							console.info(`  - Proxy host ${item.domains}: ${item.reason}`);
						});
					}
					if (skipped.redirections.length > 0) {
						skipped.redirections.forEach((item: { domains: string; reason: string }) => {
							console.info(`  - Redirection ${item.domains}: ${item.reason}`);
						});
					}
					if (skipped.layer4Forwards.length > 0) {
						skipped.layer4Forwards.forEach((item: { port: number; reason: string }) => {
							console.info(`  - Layer 4 port ${item.port}: ${item.reason}`);
						});
					}
				}
				
				toast.success(message, { autoClose: 5000 });
				queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
				queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
				queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
				setShowImportModal(false); // Close modal on success
			} else {
				const errors = data.errors || [];
				toast.error('Import failed: ' + (errors.join(', ') || 'Unknown error'));
			}
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to import Caddyfile');
		},
	});

	const importFromFileMutation = useMutation({
		mutationFn: (content: string) => caddyApi.importCaddyfileFromFile(content),
		onSuccess: (response: any) => {
			const data = response.data || response;
			if (data.success) {
				const imported = data.imported || { proxyHosts: 0, redirections: 0, layer4Forwards: 0 };
				const skipped = data.skipped || { proxyHosts: [], redirections: [], layer4Forwards: [] };
				const warnings = data.warnings || [];
				const errors = data.errors || [];
				
				let message = `Import completed: ${imported.proxyHosts} proxy hosts, ${imported.redirections} redirections, ${imported.layer4Forwards} Layer 4 forwards`;
				
				const totalSkipped = skipped.proxyHosts.length + skipped.redirections.length + skipped.layer4Forwards.length;
				if (totalSkipped > 0) {
					message += `\nSkipped: ${skipped.proxyHosts.length} proxy hosts, ${skipped.redirections.length} redirections, ${skipped.layer4Forwards.length} Layer 4 forwards`;
				}
				
				warnings.forEach((warning: string) => toast.warning(warning));
				errors.forEach((error: string) => toast.error(error));
				
				toast.success(message, { autoClose: 5000 });
				queryClient.invalidateQueries({ queryKey: ['proxyHosts'] });
				queryClient.invalidateQueries({ queryKey: ['redirectionHosts'] });
				queryClient.invalidateQueries({ queryKey: ['layer4Forwards'] });
				setShowImportModal(false);
			} else {
				const errors = data.errors || [];
				toast.error('Import failed: ' + (errors.join(', ') || 'Unknown error'));
			}
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to import Caddyfile');
		},
	});

	const isLoading =
		startMutation.isPending ||
		stopMutation.isPending ||
		reloadMutation.isPending ||
		restartMutation.isPending;

	const statusData = (status as CaddyStatus) || { running: false, status: 'unknown' };

	return (
		<div className="page-header d-print-none">
			<div className="container-xl">
				<div className="row g-2 align-items-center">
					<div className="col">
						<h2 className="page-title">Caddy Service Management</h2>
						<div className="text-muted mt-1">Control Caddy service and manage Caddyfile</div>
					</div>
				</div>
			</div>
			<div className="page-body">
				<div className="container-xl">
					{/* Service Control Card */}
					<div className="card mb-3">
						<div className="card-header">
							<h3 className="card-title">Service Control</h3>
						</div>
						<div className="card-body">
							<div className="btn-list">
								<button
									className="btn btn-success"
									onClick={() => startMutation.mutate()}
									disabled={isLoading || statusData.running}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-player-play"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M7 4v16l13 -8z" />
									</svg>
									Start
								</button>
								<button
									className="btn btn-danger"
									onClick={() => stopMutation.mutate()}
									disabled={isLoading || !statusData.running}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-player-stop"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M5 5m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z" />
									</svg>
									Stop
								</button>
								<button
									className="btn btn-warning"
									onClick={() => reloadMutation.mutate()}
									disabled={isLoading || !statusData.running}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-reload"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M19.933 13.041a8 8 0 1 1 -9.925 -8.788c3.899 -1 7.935 1.007 9.425 4.747" />
										<path d="M20 4v5h-5" />
									</svg>
									Reload
								</button>
								<button
									className="btn btn-warning"
									onClick={() => restartMutation.mutate()}
									disabled={isLoading}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-restart"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M19.933 13.041a8 8 0 1 1 -9.925 -8.788c3.899 -1 7.935 1.007 9.425 4.747" />
										<path d="M20 4v5h-5" />
										<path d="M19.933 13.041a8 8 0 1 1 -9.925 -8.788c3.899 -1 7.935 1.007 9.425 4.747" />
									</svg>
									Restart
								</button>
							</div>
						</div>
					</div>

					{/* Caddyfile Management Card */}
					<div className="card">
						<div className="card-header">
							<h3 className="card-title">Caddyfile Management</h3>
						</div>
						<div className="card-body">
							<div className="btn-list">
								<button
									className="btn btn-primary"
									onClick={() => validateMutation.mutate()}
									disabled={validateMutation.isPending}
								>
									{validateMutation.isPending ? (
										<>
											<span className="spinner-border spinner-border-sm me-2" />
											Validating...
										</>
									) : (
										<>
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon icon-tabler icon-tabler-check"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M5 12l5 5l10 -10" />
											</svg>
											Validate
										</>
									)}
								</button>
								<button
									className="btn btn-secondary"
									onClick={() => formatMutation.mutate()}
									disabled={formatMutation.isPending}
								>
									{formatMutation.isPending ? (
										<>
											<span className="spinner-border spinner-border-sm me-2" />
											Formatting...
										</>
									) : (
										<>
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon icon-tabler icon-tabler-code"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M7 8l-4 4l4 4" />
												<path d="M17 8l4 4l-4 4" />
												<path d="M14 4l-4 16" />
											</svg>
											Format
										</>
									)}
								</button>
								<button
									className="btn btn-info"
									onClick={() => setShowCaddyfileModal(true)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-file-text"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M14 3v4a1 1 0 0 0 1 1h4" />
										<path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z" />
										<path d="M9 9l1 0" />
										<path d="M9 13l6 0" />
										<path d="M9 17l6 0" />
									</svg>
									View Caddyfile
								</button>
								<button
									className="btn btn-success"
									onClick={() => regenerateMutation.mutate()}
									disabled={regenerateMutation.isPending}
								>
									{regenerateMutation.isPending ? (
										<>
											<span className="spinner-border spinner-border-sm me-2" />
											Regenerating...
										</>
									) : (
										<>
											<svg
												xmlns="http://www.w3.org/2000/svg"
												className="icon icon-tabler icon-tabler-refresh"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												strokeWidth="2"
												stroke="currentColor"
												fill="none"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<path stroke="none" d="M0 0h24v24H0z" fill="none" />
												<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />
												<path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
											</svg>
											Regenerate
										</>
									)}
								</button>
								<button
									className="btn btn-primary"
									onClick={() => setShowImportModal(true)}
									disabled={importMutation.isPending}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-upload"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7h-1" />
										<path d="M9 15l3 -3l3 3" />
										<path d="M12 12l0 9" />
									</svg>
									Import Caddyfile
								</button>
								<button
									className="btn btn-secondary"
									onClick={async () => {
										try {
											const content = await caddyApi.exportCaddyfile();
											const blob = new Blob([content], { type: 'text/plain' });
											const url = URL.createObjectURL(blob);
											const a = document.createElement('a');
											a.href = url;
											a.download = 'Caddyfile';
											document.body.appendChild(a);
											a.click();
											document.body.removeChild(a);
											URL.revokeObjectURL(url);
											toast.success('Caddyfile exported successfully');
										} catch (error: any) {
											toast.error(error.message || 'Failed to export Caddyfile');
										}
									}}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-download"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" />
										<path d="M7 11l5 5l5 -5" />
										<path d="M12 4l0 12" />
									</svg>
									Export Caddyfile
								</button>
								<button
									className="btn btn-info"
									onClick={() => setShowLogsModal(true)}
								>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="icon icon-tabler icon-tabler-file-text"
										width="20"
										height="20"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										fill="none"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path stroke="none" d="M0 0h24v24H0z" fill="none" />
										<path d="M14 3v4a1 1 0 0 0 1 1h4" />
										<path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z" />
										<path d="M9 9l1 0" />
										<path d="M9 13l6 0" />
										<path d="M9 17l6 0" />
									</svg>
									View Logs
								</button>
							</div>
							<div className="mt-3">
								<small className="text-muted">
									<strong>Validate:</strong> Check Caddyfile syntax without applying changes.
									<br />
									<strong>Format:</strong> Automatically format and indent the Caddyfile.
									<br />
									<strong>Regenerate:</strong> Rebuild Caddyfile from database and reload Caddy.
								</small>
							</div>
						</div>
					</div>

					{/* Logging Settings Card */}
					<div className="card mt-3">
						<div className="card-header">
							<h3 className="card-title">Logging Settings</h3>
						</div>
						<div className="card-body">
							<LoggingSettingsForm />
						</div>
					</div>

			{/* Caddyfile View Modal */}
			{showCaddyfileModal && (
				<CaddyfileModal
					caddyfile={caddyfile}
					loading={caddyfileLoading}
					onClose={() => setShowCaddyfileModal(false)}
				/>
			)}

			{/* Logs View Modal */}
			{showLogsModal && (
				<LogsModal
					logs={logs}
					loading={logsLoading}
					logType={logType}
					logLines={logLines}
					onLogTypeChange={setLogType}
					onLogLinesChange={setLogLines}
					onRefresh={refetchLogs}
					onClose={() => setShowLogsModal(false)}
				/>
			)}

			{/* Import Modal */}
			{showImportModal && (
				<ImportModal
					onClose={() => setShowImportModal(false)}
					onImportFromCurrent={() => {
						if (window.confirm('This will import all proxy hosts, redirections, and Layer 4 forwards from your current Caddyfile. Existing entries will be skipped. Continue?')) {
							importMutation.mutate();
						}
					}}
					onImportFromFile={(content: string) => {
						if (window.confirm('This will import all proxy hosts, redirections, and Layer 4 forwards from the uploaded file. Existing entries will be skipped. Continue?')) {
							importFromFileMutation.mutate(content);
						}
					}}
					importing={importMutation.isPending || importFromFileMutation.isPending}
				/>
			)}
				</div>
			</div>
		</div>
	);
}

function ImportModal({
	onClose,
	onImportFromCurrent,
	onImportFromFile,
	importing,
}: {
	onClose: () => void;
	onImportFromCurrent: () => void;
	onImportFromFile: (content: string) => void;
	importing: boolean;
}) {
	const [fileContent, setFileContent] = useState('');
	const [useFile, setUseFile] = useState(false);

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = (event) => {
				const content = event.target?.result as string;
				setFileContent(content);
				setUseFile(true);
			};
			reader.readAsText(file);
		}
	};

	return (
		<div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Import Caddyfile</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							disabled={importing}
							aria-label="Close"
						></button>
					</div>
					<div className="modal-body">
						<div className="mb-3">
							<label className="form-label">Import from:</label>
							<div className="form-check">
								<input
									className="form-check-input"
									type="radio"
									name="importSource"
									id="importCurrent"
									checked={!useFile}
									onChange={() => setUseFile(false)}
									disabled={importing}
								/>
								<label className="form-check-label" htmlFor="importCurrent">
									Current Caddyfile (best effort)
								</label>
							</div>
							<div className="form-check">
								<input
									className="form-check-input"
									type="radio"
									name="importSource"
									id="importFile"
									checked={useFile}
									onChange={() => setUseFile(true)}
									disabled={importing}
								/>
								<label className="form-check-label" htmlFor="importFile">
									Uploaded file
								</label>
							</div>
						</div>

						{useFile && (
							<div className="mb-3">
								<label className="form-label" htmlFor="caddyfileFile">
									Select Caddyfile
								</label>
								<input
									id="caddyfileFile"
									type="file"
									className="form-control"
									accept=".conf,.txt,text/plain"
									onChange={handleFileChange}
									disabled={importing}
								/>
								{fileContent && (
									<div className="mt-2">
										<small className="text-muted">
											File loaded ({fileContent.split('\n').length} lines)
										</small>
									</div>
								)}
							</div>
						)}

						<div className="alert alert-info">
							<strong>Note:</strong> This will import proxy hosts, redirections, and Layer 4 forwards.
							Existing entries with the same domains/ports will be skipped.
						</div>
					</div>
					<div className="modal-footer">
						<button
							type="button"
							className="btn btn-secondary"
							onClick={onClose}
							disabled={importing}
						>
							Cancel
						</button>
						<button
							type="button"
							className="btn btn-primary"
							onClick={() => {
								if (useFile) {
									if (!fileContent) {
										toast.error('Please select a file first');
										return;
									}
									onImportFromFile(fileContent);
								} else {
									onImportFromCurrent();
								}
							}}
							disabled={importing || (useFile && !fileContent)}
						>
							{importing ? (
								<>
									<span className="spinner-border spinner-border-sm me-2" />
									Importing...
								</>
							) : (
								'Import'
							)}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

function CaddyfileModal({
	caddyfile,
	loading,
	onClose,
}: {
	caddyfile: CaddyfileResponse | undefined;
	loading: boolean;
	onClose: () => void;
}) {
	return (
		<div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog modal-xl modal-dialog-scrollable">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Caddyfile</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							aria-label="Close"
						></button>
					</div>
					<div className="modal-body">
						{loading ? (
							<div className="text-center py-4">
								<div className="spinner-border" role="status">
									<span className="visually-hidden">Loading...</span>
								</div>
							</div>
						) : (
							<pre className="bg-dark text-light p-3 rounded" style={{ maxHeight: '70vh', overflow: 'auto' }}>
								<code>{caddyfile?.content || 'Failed to load Caddyfile'}</code>
							</pre>
						)}
					</div>
					<div className="modal-footer">
						<button type="button" className="btn btn-secondary" onClick={onClose}>
							Close
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

function LogsModal({
	logs,
	loading,
	logType,
	logLines,
	onLogTypeChange,
	onLogLinesChange,
	onRefresh,
	onClose,
}: {
	logs: CaddyLogsResponse | undefined;
	loading: boolean;
	logType: 'access' | 'error' | 'journal';
	logLines: number;
	onLogTypeChange: (type: 'access' | 'error' | 'journal') => void;
	onLogLinesChange: (lines: number) => void;
	onRefresh: () => void;
	onClose: () => void;
}) {
	return (
		<div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog modal-xl modal-dialog-scrollable">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Caddy Logs</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							aria-label="Close"
						></button>
					</div>
					<div className="modal-body">
						<div className="row mb-3">
							<div className="col-md-6">
								<label className="form-label">Log Type</label>
								<select
									className="form-select"
									value={logType}
									onChange={(e) => onLogTypeChange(e.target.value as 'access' | 'error' | 'journal')}
								>
									<option value="journal">Systemd Journal</option>
									<option value="access">Access Log</option>
									<option value="error">Error Log</option>
								</select>
							</div>
							<div className="col-md-4">
								<label className="form-label">Lines</label>
								<select
									className="form-select"
									value={logLines}
									onChange={(e) => onLogLinesChange(parseInt(e.target.value))}
								>
									<option value="50">50</option>
									<option value="100">100</option>
									<option value="200">200</option>
									<option value="500">500</option>
									<option value="1000">1000</option>
								</select>
							</div>
							<div className="col-md-2 d-flex align-items-end">
								<button
									type="button"
									className="btn btn-sm btn-primary w-100"
									onClick={() => onRefresh()}
									disabled={loading}
								>
									{loading ? (
										<span className="spinner-border spinner-border-sm" />
									) : (
										'Refresh'
									)}
								</button>
							</div>
						</div>
						{loading ? (
							<div className="text-center py-4">
								<div className="spinner-border" role="status">
									<span className="visually-hidden">Loading...</span>
								</div>
							</div>
						) : (
							<pre
								className="bg-dark text-light p-3 rounded"
								style={{
									maxHeight: '70vh',
									overflow: 'auto',
									fontSize: '0.875rem',
									whiteSpace: 'pre-wrap',
									wordBreak: 'break-word',
								}}
							>
								<code>{logs?.content || 'No logs available'}</code>
							</pre>
						)}
					</div>
					<div className="modal-footer">
						<small className="text-muted me-auto">
							Logs auto-refresh every 5 seconds
						</small>
						<button type="button" className="btn btn-secondary" onClick={onClose}>
							Close
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}


function LoggingSettingsForm() {
	const queryClient = useQueryClient();
	
	const { data: settings, isLoading, error } = useQuery({
		queryKey: ['loggingSettings'],
		queryFn: async () => {
			const response = await caddyApi.getLoggingSettings();
			return response.data || response;
		},
		retry: 1,
	});

	const updateMutation = useMutation({
		mutationFn: (data: Partial<LoggingSettings>) => caddyApi.updateLoggingSettings(data),
		onSuccess: () => {
			toast.success('Logging settings updated');
			queryClient.invalidateQueries({ queryKey: ['loggingSettings'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.error || error.message || 'Failed to update logging settings');
		},
	});

	const [formData, setFormData] = useState<Partial<LoggingSettings>>({
		enabled: true,
		output: 'stdout',
		format: 'console',
		level: 'INFO',
		include_timestamp: true,
	});

	useEffect(() => {
		if (settings) {
			// Handle both direct settings object and wrapped response
			const settingsData = (settings as any).data || settings;
			setFormData(settingsData as Partial<LoggingSettings>);
		}
	}, [settings]);

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		updateMutation.mutate(formData);
	};

	const handleChange = (field: keyof LoggingSettings, value: any) => {
		setFormData(prev => ({ ...prev, [field]: value }));
	};

	if (isLoading) {
		return <div className="text-center py-4"><div className="spinner-border" role="status" /></div>;
	}

	if (error) {
		console.error('Error loading logging settings:', error);
		// Still show the form with defaults even if API fails
	}

	return (
		<form onSubmit={handleSubmit}>
			<div className="row">
				<div className="col-md-6">
					<div className="mb-3">
						<div className="form-check form-switch">
							<input
								className="form-check-input"
								type="checkbox"
								id="loggingEnabled"
								checked={formData.enabled ?? true}
								onChange={(e) => handleChange('enabled', e.target.checked)}
							/>
							<label className="form-check-label" htmlFor="loggingEnabled">
								Enable Logging
							</label>
						</div>
					</div>

					<div className="mb-3">
						<label className="form-label">Output</label>
						<select
							className="form-select"
							value={formData.output || 'stdout'}
							onChange={(e) => handleChange('output', e.target.value)}
							disabled={!formData.enabled}
						>
							<option value="stdout">Standard Output (stdout)</option>
							<option value="stderr">Standard Error (stderr)</option>
							<option value="file">File</option>
						</select>
					</div>

					{formData.output === 'file' && (
						<>
							<div className="mb-3">
								<label className="form-label">File Path</label>
								<input
									type="text"
									className="form-control"
									value={formData.file_path || ''}
									onChange={(e) => handleChange('file_path', e.target.value)}
									placeholder="/var/log/caddy/access.log"
									disabled={!formData.enabled}
								/>
							</div>
							<div className="row">
								<div className="col-md-4">
									<div className="mb-3">
										<label className="form-label">Roll Size (e.g., 1000mb)</label>
										<input
											type="text"
											className="form-control"
											value={formData.file_roll_size || ''}
											onChange={(e) => handleChange('file_roll_size', e.target.value || null)}
											placeholder="1000mb"
											disabled={!formData.enabled}
										/>
										<small className="text-muted">e.g., 1000mb, 1gb</small>
									</div>
								</div>
								<div className="col-md-4">
									<div className="mb-3">
										<label className="form-label">Roll Keep</label>
										<input
											type="number"
											className="form-control"
											value={formData.file_roll_keep || ''}
											onChange={(e) => handleChange('file_roll_keep', e.target.value ? parseInt(e.target.value) : null)}
											placeholder="5"
											disabled={!formData.enabled}
										/>
										<small className="text-muted">Number of files</small>
									</div>
								</div>
								<div className="col-md-4">
									<div className="mb-3">
										<label className="form-label">Roll Keep For</label>
										<input
											type="text"
											className="form-control"
											value={formData.file_roll_keep_for || ''}
											onChange={(e) => handleChange('file_roll_keep_for', e.target.value || null)}
											placeholder="168h"
											disabled={!formData.enabled}
										/>
										<small className="text-muted">e.g., 168h, 7d, 24h</small>
									</div>
								</div>
							</div>
						</>
					)}
				</div>

				<div className="col-md-6">
					<div className="mb-3">
						<label className="form-label">Format</label>
						<select
							className="form-select"
							value={formData.format || 'console'}
							onChange={(e) => handleChange('format', e.target.value)}
							disabled={!formData.enabled}
						>
							<option value="console">Console</option>
							<option value="json">JSON</option>
							<option value="jsonl">JSON Lines</option>
						</select>
					</div>

					<div className="mb-3">
						<label className="form-label">Log Level</label>
						<select
							className="form-select"
							value={formData.level || 'INFO'}
							onChange={(e) => handleChange('level', e.target.value)}
							disabled={!formData.enabled}
						>
							<option value="DEBUG">DEBUG</option>
							<option value="INFO">INFO</option>
							<option value="WARN">WARN</option>
							<option value="ERROR">ERROR</option>
						</select>
					</div>
				</div>
			</div>

			<div className="mt-3">
				<button
					type="submit"
					className="btn btn-primary"
					disabled={updateMutation.isPending || !formData.enabled}
				>
					{updateMutation.isPending ? (
						<>
							<span className="spinner-border spinner-border-sm me-2" />
							Saving...
						</>
					) : (
						'Save Settings'
					)}
				</button>
				<small className="text-muted ms-3">
					Changes will be applied when you regenerate the Caddyfile.
				</small>
			</div>
		</form>
	);
}
