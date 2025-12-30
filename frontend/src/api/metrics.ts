import { apiClient } from './client';

export interface DomainMetric {
	domain: string;
	requests: number;
	bytes: number;
	statusCodes: Record<string, number>;
	methods: Record<string, number>;
	configured: boolean;
}

export interface DomainMetricsResponse {
	success: boolean;
	data: DomainMetric[];
	total: number;
	period: string;
}

export const metricsApi = {
	getDomainMetrics: (hours: number = 24, limit: number = 50) =>
		apiClient.get<DomainMetricsResponse>(`/metrics/domains?hours=${hours}&limit=${limit}`),
};

