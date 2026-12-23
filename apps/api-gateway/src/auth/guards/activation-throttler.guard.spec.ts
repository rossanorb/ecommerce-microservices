import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerModuleOptions,
  ThrottlerStorageService,
} from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { MESSAGES } from '../../../../../shared/messages';
import { ActivationThrottlerGuard } from './activation-throttler.guard';

class TestResolver {
  activation() {
    return 'ok';
  }
}

function createGraphqlContext(ip: string): {
  context: ExecutionContext;
  header: ReturnType<typeof vi.fn>;
} {
  const header = vi.fn();
  const response = {
    header,
    setHeader: vi.fn(),
  } as unknown as Response;
  const req = { ip, headers: {}, res: response } as unknown as Request;
  const handler = function activation() {};
  const context = {
    getType: () => 'graphql',
    getArgs: () => [undefined, { token: 'token' }, { req }, {}],
    getClass: () => TestResolver,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => undefined,
      getResponse: () => undefined,
    }),
  } as unknown as ExecutionContext;

  return { context, header };
}

describe('ActivationThrottlerGuard', () => {
  const options: ThrottlerModuleOptions = {
    errorMessage: MESSAGES.TOO_MANY_REQUESTS,
    throttlers: [{ limit: 2, ttl: 60_000, blockDuration: 60_000 }],
  };
  let guard: ActivationThrottlerGuard;

  beforeEach(async () => {
    guard = new ActivationThrottlerGuard(
      options,
      new ThrottlerStorageService(),
      new Reflector(),
    );
    await guard.onModuleInit();
  });

  it('reads the request from the GraphQL context and blocks an IP after the limit', async () => {
    const { context: firstIp, header } = createGraphqlContext('203.0.113.10');

    await expect(guard.canActivate(firstIp)).resolves.toBe(true);
    await expect(guard.canActivate(firstIp)).resolves.toBe(true);
    await expect(guard.canActivate(firstIp)).rejects.toMatchObject({
      message: MESSAGES.TOO_MANY_REQUESTS,
      status: 429,
    });
    expect(header).toHaveBeenCalledWith('Retry-After', expect.any(Number));
  });

  it('keeps the count separate for each IP', async () => {
    const { context: firstIp } = createGraphqlContext('203.0.113.10');
    const { context: secondIp } = createGraphqlContext('203.0.113.11');

    await expect(guard.canActivate(firstIp)).resolves.toBe(true);
    await expect(guard.canActivate(firstIp)).resolves.toBe(true);
    await expect(guard.canActivate(secondIp)).resolves.toBe(true);
  });
});
