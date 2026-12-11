import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class Authentication extends AuthGuard('local') {
  getRequest<T = any>(context: ExecutionContext): T {
    if (context.getType() === 'rpc') {
      const payload = context.switchToRpc().getData();
      if (payload && typeof payload === 'object') {
        Object.defineProperty(payload, 'body', {
          value: payload,
          enumerable: false,
          configurable: true,
        });
        return payload as T;
      }

      return { body: payload } as T;
    }

    return context.switchToHttp().getRequest<T>();
  }
}
