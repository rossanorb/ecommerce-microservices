import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

const PASSWORD_SALT_ROUNDS = 10;
const hashPassword = (password: string): string =>
  bcrypt.hashSync(password, PASSWORD_SALT_ROUNDS);

export interface AuthenticatedUser {
  id: number;
  email: string;
}

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
  ) {}

  private readonly users = [
    {
      id: 1,
      email: 'admin@email.com',
      password: hashPassword('123'),
    },
    {
      id: 2,
      email: 'john_doe@domain.com',
      password: hashPassword('not_secure_password'),
    },
    {
      id: 3,
      email: 'jane_smith@domain.com',
      password: hashPassword('not_secure_password'),
    },
  ];

  findOne(username: string) {
    return this.users.find((user) => user.email === username);
  }

  validateUser(username: string, password: string): AuthenticatedUser | null {
    const user = this.findOne(username);
    if (user && bcrypt.compareSync(password, user.password)) {
      const { password: _password, ...result } = user;
      return result;
    }
    return null;
  }

  login(user: AuthenticatedUser) {
    return {
      access_token: this.jwtService.sign({
        email: user.email,
        sub: user.id,
      }),
      user,
    };
  }
}
