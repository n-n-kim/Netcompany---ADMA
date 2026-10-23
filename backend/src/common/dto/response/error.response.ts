export interface ErrorResponse {
  statusCode: number;
  message: string;
  /** Danh sách lỗi chi tiết; phần tử là chuỗi hoặc object (ví dụ lỗi kiểm tra khi nộp: code + id liên quan). */
  messages?: Array<string | Record<string, unknown>>;
  error: string;
  timestamp: string;
  path: string;
  method: string;
}

