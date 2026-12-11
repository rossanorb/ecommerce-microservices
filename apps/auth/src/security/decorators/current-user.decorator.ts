import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth.service.js';

export const CurrentUser = createParamDecorator(
  (
    _data: unknown,
    context: ExecutionContext,
  ): AuthenticatedUser | undefined => {
    if (context.getType() === 'rpc') {
      return context.switchToRpc().getData()?.user;
    }

    return context.switchToHttp().getRequest()?.user;
  },
);
