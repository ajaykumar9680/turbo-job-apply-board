import {
  BadRequestException,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PlanTier } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const FREE_SIGNUP_CREDITS = 25;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  async register(input: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase() }
    });
    if (existing) {
      throw new BadRequestException('Email already in use');
    }

    const passwordHash = await hash(input.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        name: input.name?.trim() || null,
        tier: PlanTier.FREE,
        creditLedger: {
          create: {
            delta: FREE_SIGNUP_CREDITS,
            reason: 'signup_welcome'
          }
        }
      }
    });

    return this.buildSession(user.id, user.email, user.name, user.tier);
  }

  async login(input: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase() }
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isValid = await compare(input.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildSession(user.id, user.email, user.name, user.tier);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId }
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      tier: user.tier
    };
  }

  private async buildSession(
    userId: string,
    email: string,
    name: string | null,
    tier: PlanTier
  ) {
    const secret = this.config.get<string>('JWT_SECRET') || 'dev-jwt-secret';
    const token = await this.jwt.signAsync(
      { sub: userId, email },
      {
        secret,
        expiresIn: '7d'
      }
    );

    return {
      token,
      user: {
        id: userId,
        email,
        name,
        tier
      }
    };
  }
}
