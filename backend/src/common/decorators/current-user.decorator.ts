import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserPayload } from 'src/common/types/user-payload';

export const CurrentUser = createParamDecorator(
  (data: keyof UserPayload | undefined, ctx: ExecutionContext): UserPayload | UserPayload[keyof UserPayload] => {
    const request = ctx.switchToHttp().getRequest();
    const user: UserPayload = request.user;

    return data ? user?.[data] : user;
  },
);


