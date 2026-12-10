import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JwtSignOptions } from '@nestjs/jwt';
import { JwtService } from '@nestjs/jwt';
import { verify } from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import type {
  AccessTokenPayload,
  AuthenticatedUser,
  RefreshTokenPayload,
} from '../../common/auth/auth.types.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { Role } from '../../generated/prisma/enums.js';
import type { LoginDto } from './dto/login.dto.js';

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: AuthenticatedUser;
}

export interface RefreshResult {
  accessToken: string;
}

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
}

const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const toAuthenticatedUser = (
  user: Pick<StoredUser, 'id' | 'email' | 'role'>,
): AuthenticatedUser => ({
  id: user.id,
  email: user.email,
  role: user.role,
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });

    if (
      !user ||
      user.role !== dto.role ||
      !(await verify(user.passwordHash, dto.password))
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = await this.signAccessToken(user);
    const refreshToken = await this.signRefreshToken(user);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: this.expiresAt(refreshToken),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: toAuthenticatedUser(user),
    };
  }

  async refresh(refreshToken: string): Promise<RefreshResult> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });

    if (
      !stored ||
      stored.userId !== payload.sub ||
      stored.expiresAt <= new Date()
    ) {
      if (stored) {
        await this.prisma.refreshToken.deleteMany({ where: { id: stored.id } });
      }
      throw new UnauthorizedException('Invalid refresh token');
    }

    return { accessToken: await this.signAccessToken(stored.user) };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { tokenHash: hashToken(refreshToken) },
    });
  }

  private signAccessToken(user: Pick<StoredUser, 'id' | 'role'>): Promise<string> {
    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    return this.jwt.signAsync(payload);
  }

  private signRefreshToken(user: Pick<StoredUser, 'id'>): Promise<string> {
    const payload: RefreshTokenPayload = { sub: user.id, jti: randomUUID() };
    return this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: (this.config.get<string>('JWT_REFRESH_TTL') ??
        '7d') as JwtSignOptions['expiresIn'],
    });
  }

  private async verifyRefreshToken(
    token: string,
  ): Promise<RefreshTokenPayload> {
    try {
      return await this.jwt.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private expiresAt(token: string): Date {
    const decoded = this.jwt.decode<{ exp?: number }>(token);
    if (!decoded?.exp) {
      throw new Error('Refresh token has no expiration');
    }
    return new Date(decoded.exp * 1000);
  }
}
