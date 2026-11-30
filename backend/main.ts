import 'reflect-metadata';
import { Body, Controller, Get, Headers, HttpException, HttpCode, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { timingSafeEqual } from 'node:crypto';
import { AuthMail } from './auth-mail';
import { AuthService } from './auth-service';
import { EmployeeDirectory, EmployeeDirectoryController } from './employee-directory';

type Payload = Record<string, unknown>;

function response(result: { status: number; error?: string }) {
  const { status, ...body } = result;
  if (status >= 400) throw new HttpException(body, status);
  return { ok: true, ...body };
}

@Controller('auth')
class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login') @HttpCode(200)
  async login(@Body() body: Payload) { return response(await this.auth.login(body ?? {})); }

  @Post('verify') @HttpCode(200)
  async verify(@Body() body: Payload) { return response(await this.auth.verify(body ?? {})); }

  @Post('resend') @HttpCode(200)
  async resend(@Body() body: Payload) { return response(await this.auth.resend(body ?? {})); }

  @Post('logout') @HttpCode(200)
  async logout(@Body() body: Payload) { return response(await this.auth.logout(body ?? {})); }

  @Post('forgot-password') @HttpCode(200)
  async forgot(@Body() body: Payload) { return response(await this.auth.forgot(body ?? {})); }

  @Post('reset-password') @HttpCode(200)
  async reset(@Body() body: Payload) { return response(await this.auth.reset(body ?? {})); }

  @Get('session')
  session(@Headers('authorization') authorization?: string) {
    return this.lookup(authorization, 'session');
  }

  @Get('pending')
  pending(@Headers('authorization') authorization?: string) {
    return this.lookup(authorization, 'verify');
  }

  private async lookup(authorization: string | undefined, purpose: 'session' | 'verify') {
    const email = await this.auth.lookup(authorization?.replace(/^Bearer /, ''), purpose);
    if (!email) throw new HttpException({ error: 'unauthorized' }, 401);
    return { email };
  }
}

@Controller()
class HealthController {
  @Get('health')
  health() { return { status: 'ok' }; }
}

@Module({ controllers: [AuthController, HealthController, EmployeeDirectoryController], providers: [AuthService, AuthMail, EmployeeDirectory] })
class AppModule {}

async function main() {
  const secret = process.env.AUTH_INTERNAL_KEY ?? '';
  if (process.env.NODE_ENV === 'production' && secret.length < 32) {
    throw new Error('Set AUTH_INTERNAL_KEY to at least 32 characters.');
  }
  const key = Buffer.from(secret);
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use((req: { headers: Record<string, string | undefined> }, res: {
    setHeader(name: string, value: string): void;
    status(code: number): { json(body: object): void };
  }, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    const supplied = Buffer.from(req.headers['x-auth-internal-key'] ?? '');
    if (key.length && (key.length !== supplied.length || !timingSafeEqual(key, supplied))) {
      res.status(403).json({ error: 'forbidden' });
      return;
    }
    next();
  });
  await app.listen(Number(process.env.AUTH_PORT ?? 3001), '127.0.0.1');
}

void main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
