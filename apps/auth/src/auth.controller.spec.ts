import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let authController: AuthController;
  const authService = {
    login: vi.fn().mockReturnValue({ access_token: 'signed-token' }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    authController = app.get<AuthController>(AuthController);
  });

  describe('login', () => {
    it('passes the authenticated user to the service', () => {
      const user = { id: 1, email: 'admin@email.com' };

      expect(authController.login(user)).toEqual({
        access_token: 'signed-token',
      });
      expect(authService.login).toHaveBeenCalledWith(user);
    });
  });
});
