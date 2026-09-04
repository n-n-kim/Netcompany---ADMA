import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorResponse } from '../dto/response/error.response';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal Server Error';
    let messages: string[] | undefined = undefined;
    let errorStr = 'INTERNAL_SERVER_ERROR';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse() as any;

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        // Xử lý message chung
        if (exceptionResponse.message) {
          message = exceptionResponse.message;
        }

        // Kiểm tra lỗi Validation (từ ZodValidationPipe)
        if (exceptionResponse.errors) {
          messages = Array.isArray(exceptionResponse.errors)
            ? exceptionResponse.errors
            : [JSON.stringify(exceptionResponse.errors)];
        }
        // Kiểm tra lỗi Validation từ class-validator (ValidationPipe mặc định của Nest)
        else if (Array.isArray(exceptionResponse.message)) {
          messages = exceptionResponse.message;
          message = 'Validation Error';
        }
      }

      // Convert tên Error class (VD: BadRequestException) thành BAD_REQUEST_EXCEPTION
      errorStr = exception.name
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .toUpperCase();
    } else {
      // Bắt các lỗi văng ra không thuộc HttpException (code lỡ throw Error)
      console.error('Unhandled Exception:', exception);
    }

    const errorResponse: ErrorResponse = {
      statusCode,
      message: Array.isArray(message) ? message[0] : message, // Đảm bảo message luôn là string
      error: errorStr,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    };

    // Chỉ thêm property messages nếu nó là lỗi validation
    if (messages && messages.length > 0) {
      errorResponse.messages = messages;
    }

    response.status(statusCode).json(errorResponse);
  }
}
