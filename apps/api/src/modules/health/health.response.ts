export type HealthResponse =
  | {
      status: 'ok';
      database: { status: 'up'; postgis: string };
      timestamp: string;
    }
  | {
      status: 'error';
      database: { status: 'down' };
      timestamp: string;
    };
