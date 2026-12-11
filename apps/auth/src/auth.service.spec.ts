import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const jwtService = new JwtService({ secret: 'test-secret' });
  const authService = new AuthService(jwtService);

  it('validates credentials and omits the password', () => {
    expect(authService.validateUser('admin@email.com', '123')).toEqual({
      id: 1,
      email: 'admin@email.com',
    });
    expect(authService.validateUser('admin@email.com', 'wrong')).toBeNull();
  });

  it('signs a token for the authenticated user', () => {
    const user = { id: 1, email: 'admin@email.com' };

    const result = authService.login(user);

    expect(result.user).toEqual(user);
    expect(jwtService.verify(result.access_token)).toMatchObject({
      sub: 1,
      email: 'admin@email.com',
    });
  });
});
