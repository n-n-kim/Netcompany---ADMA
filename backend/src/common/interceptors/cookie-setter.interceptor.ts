import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, Observable } from 'rxjs';
import { CoreResponse } from '../dto/response/success.response';
import { CookieParam, COOKIES_PARAMS } from '../decorators/cookie-params.decorator';

export class CookiesSetterInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Observable<any> | Promise<Observable<any>> {
    const response = context.switchToHttp().getResponse();
    const cookieParamList = this.reflector.get<CookieParam[]>(
      COOKIES_PARAMS,
      context.getHandler(),
    );
    if(!cookieParamList || !cookieParamList.length){
      return next.handle();
    }
    return next.handle().pipe(
      map((payload: CoreResponse) => {
        const existData = payload.data;
        if (cookieParamList?.length && existData) {
          cookieParamList.map((item) => {
            response.cookie(item.name, payload.data![`${item.name}`], {
              ...item.options,
            });
            delete payload.data![`${item.name}`];
          });
        }
        return payload;
      }),
    );
  }
}

