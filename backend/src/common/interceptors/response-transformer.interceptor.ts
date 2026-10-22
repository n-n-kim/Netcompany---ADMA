import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { BYPASS_RESPONSE_INTERCEPTOR } from '../decorators/bypass-response-interceptor.decorator';
import { SuccessResponse } from '../dto/response/success.response';

@Injectable()
export class ResponseTransformerInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) { }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const bypass = this.reflector.getAllAndOverride<boolean>(
      BYPASS_RESPONSE_INTERCEPTOR,
      [context.getHandler(), context.getClass()],
    );

    if (bypass) {
      return next.handle();
    }

    return next.handle().pipe(
      map((payload) => this.transform(payload)),
    );
  }

  private transform(payload: any): SuccessResponse {

    const { data, metadata, message } = payload ?? {};

    return new SuccessResponse({
      message: message ?? 'Success',
      timestamp: new Date(),
      data: data ?? null,
      metadata: metadata ?? undefined,
    });
  }
}

