import { Test, TestingModule } from '@nestjs/testing';
import { AuthResolver } from './auth.resolver.js';
import { LoginInput } from './dto/user-input.dto.js';
import { of } from 'rxjs';

describe('AuthResolver', () => {
  let resolver: AuthResolver;
  const authService = {
    send: vi.fn().mockReturnValue(of('remote-token')),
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

  it('sends the login command and returns the auth service response', async () => {
    const loginInput: LoginInput = { username: 'user', password: 'pass' };

    await expect(resolver.login(loginInput)).resolves.toBe('remote-token');
    expect(authService.send).toHaveBeenCalledWith({ cmd: 'login' }, loginInput);
  });
});
