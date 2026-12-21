import { Test, TestingModule } from '@nestjs/testing';
import { AuthResolver } from './auth.resolver';
import { LoginInput } from './dto/login-input.dto';
import { of, throwError } from 'rxjs';
import { MESSAGES } from '../../../../shared/messages';

describe('AuthResolver', () => {
  let resolver: AuthResolver;
  const authService = {
    send: vi.fn().mockReturnValue(
      of({
        access_token: 'remote-token',
        user: { id: 1, email: 'admin@email.com' },
      }),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthResolver,
        { provide: 'AUTH_SERVICE', useValue: authService },
      ],
    }).compile();

    resolver = module.get<AuthResolver>(AuthResolver);
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
  });

  it('sends the login command and returns the token and user', async () => {
    const loginInput: LoginInput = {
      email: 'admin@email.com',
      password: '123',
    };

    await expect(resolver.login(loginInput)).resolves.toEqual({
      access_token: 'remote-token',
      user: { id: 1, email: 'admin@email.com' },
    });
    expect(authService.send).toHaveBeenCalledWith({ cmd: 'login' }, loginInput);
  });

  it('maps an RPC authentication error to an UnauthorizedException', async () => {
    authService.send.mockReturnValueOnce(
      throwError(() => ({
        status: 'error',
        message: MESSAGES.INVALID_CREDENTIALS,
      })),
    );
    const loginInput: LoginInput = {
      email: 'admin@email.com',
      password: 'wrong',
    };

    await expect(resolver.login(loginInput)).rejects.toMatchObject({
      message: MESSAGES.INVALID_CREDENTIALS,
      status: 401,
    });
  });
});
