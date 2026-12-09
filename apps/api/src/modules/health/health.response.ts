export interface HealthResponse {
  status: 'ok' | 'error';
  database: { status: 'up' | 'down'; postgis?: string };
  timestamp: string;
}
