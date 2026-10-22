export interface CoreResponse {
  message: string;
  data: Record<string, any> | null;
  metadata?: Record<string, any>;
}

export class SuccessResponse {
  message: string;
  timestamp: Date;
  data: Record<string, any> | null;
  metadata?: Record<string, any>;

  constructor(partial: Partial<SuccessResponse>) {
    Object.assign(this, partial);
  }
}

