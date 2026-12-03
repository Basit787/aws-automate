import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { ALLOW_WITHOUT_ACCOUNT } from './allow-without-account.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) {
      return true;
    }
    const req = ctx.switchToHttp().getRequest<Request>();
    const state = await this.auth.state(req.headers);
    if (state === 'unlocked') {
      return true;
    }
    const allowWithoutAccount = this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_ACCOUNT, [ctx.getHandler(), ctx.getClass()]);
    if (state === 'needs_account' && allowWithoutAccount) {
      return true;
    }
    throw new UnauthorizedException({ error: state === 'locked' ? 'Vault is locked' : 'Not signed in', state });
  }
}
