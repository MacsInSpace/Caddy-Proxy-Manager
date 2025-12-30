import { useQuery } from '@tanstack/react-query';
import { proxyHostsApi } from '../api/proxyHosts';
import { redirectionHostsApi } from '../api/redirectionHosts';
import { caddyApi } from '../api/caddy';
import { metricsApi } from '../api/metrics';

export default function Dashboard() {
	const { data: proxyHosts } = useQuery({
		queryKey: ['proxyHosts'],
		queryFn: async () => {
			const response = await proxyHostsApi.getAll();
			return response.data || [];
		},
	});

	const { data: redirectionHosts } = useQuery({
		queryKey: ['redirectionHosts'],
		queryFn: async () => {
			const response = await redirectionHostsApi.getAll();
			return response.data || [];
		},
	});

	const { data: caddyStatus } = useQuery({
		queryKey: ['caddyStatus'],
		queryFn: async () => {
			const response = await caddyApi.getStatus();
			return response.data;
		},
		refetchInterval: 5000,
	});

	const { data: domainMetrics } = useQuery({
		queryKey: ['domainMetrics'],
		queryFn: async () => {
			const response = await metricsApi.getDomainMetrics(24, 10);
			return response.data || response;
		},
		refetchInterval: 60000, // Refresh every minute
	});

	const enabledProxyHosts = proxyHosts?.filter((h) => h.enabled).length || 0;
	const disabledProxyHosts = (proxyHosts?.length || 0) - enabledProxyHosts;
	const enabledRedirections = redirectionHosts?.filter((h) => h.enabled).length || 0;
	
	// Calculate total visitor requests from metrics
	const metricsData = domainMetrics?.data || [];
	const totalRequests = Array.isArray(metricsData) 
		? metricsData.reduce((sum: number, metric: any) => sum + (metric.requests || 0), 0)
		: 0;

	return (
		<div className="page-header d-print-none">
			<div className="container-xl">
				<div className="row g-2 align-items-center">
					<div className="col">
						<h2 className="page-title">Dashboard</h2>
					</div>
				</div>
			</div>
			<div className="page-body">
				<div className="container-xl">
					{/* Overview Cards */}
					<div className="row row-cards">
						<div className="col-sm-6 col-lg-3">
							<div className="card">
								<div className="card-body">
									<div className="d-flex align-items-center">
										<div className="subheader">Service Status</div>
									</div>
									<div className="h1 mb-3">
										{caddyStatus?.running ? (
											<span className="badge bg-success text-white">Running</span>
										) : (
											<span className="badge bg-danger text-white">Stopped</span>
										)}
									</div>
									<div className="text-muted small">
										{caddyStatus?.apiResponding ? 'API responding' : caddyStatus?.running ? 'API not responding' : 'Service stopped'}
									</div>
								</div>
							</div>
						</div>
						<div className="col-sm-6 col-lg-3">
							<div className="card">
								<div className="card-body">
									<div className="d-flex align-items-center">
										<div className="subheader">Proxy Hosts</div>
									</div>
									<div className="h1 mb-3">
										{proxyHosts?.length || 0}
									</div>
									<div className="d-flex mb-2">
										<span className="text-success">{enabledProxyHosts} enabled</span>
										{disabledProxyHosts > 0 && (
											<span className="text-muted ms-2">{disabledProxyHosts} disabled</span>
										)}
									</div>
								</div>
							</div>
						</div>
						<div className="col-sm-6 col-lg-3">
							<div className="card">
								<div className="card-body">
									<div className="d-flex align-items-center">
										<div className="subheader">Redirections</div>
									</div>
									<div className="h1 mb-3">
										{redirectionHosts?.length || 0}
									</div>
									<div className="d-flex mb-2">
										<span className="text-success">{enabledRedirections} enabled</span>
									</div>
								</div>
							</div>
						</div>
						<div className="col-sm-6 col-lg-3">
							<div className="card">
								<div className="card-body">
									<div className="d-flex align-items-center">
										<div className="subheader">Visitor Requests</div>
									</div>
									<div className="h1 mb-3">
										{totalRequests.toLocaleString()}
									</div>
									<div className="text-muted small">
										Last 24 hours
									</div>
								</div>
							</div>
						</div>
					</div>

				</div>
			</div>
		</div>
	);
}

