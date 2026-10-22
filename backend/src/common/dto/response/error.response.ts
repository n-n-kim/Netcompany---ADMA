export interface ErrorResponse {
  statusCode: number;
  message: string;
  messages?: string[];
  error: string;
  timestamp: string;
  path: string;
  method: string;
}

