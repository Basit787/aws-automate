import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  Post,
  Put,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { toHttpException } from '../common/http/to-http-exception.js';
import { UnlockLimiter } from '../vault/lib/unlock-limiter.js';
import { VaultService } from '../vault/vault.service.js';
import { AuthService } from './auth.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { SetupDto } from './dto/setup.dto.js';
import { StatusDto } from './dto/status.dto.js';
import { UnlockDto } from './dto/unlock.dto.js';
import { toStatusDto } from './parsers/api.parser.js';
import { AllowWithoutAccount } from './allow-without-account.decorator.js';
import { Public } from './public.decorator.js';

const forwardCookies = (from: globalThis.Response, to: Response) => {
  const cookies = from.headers.getSetCookie();
  if (cookies.length) {
    to.setHeader('Set-Cookie', cookies);
  }
};

@ApiTags('auth')
@Controller()
export class AuthController {
  private readonly limiter = new UnlockLimiter();

  constructor(
    private readonly auth: AuthService,
    private readonly vault: VaultService,
  ) {}

  private async status(
    req: Request,
    rootWarning?: boolean,
  ): Promise<StatusDto> {
    const [state, user] = await Promise.all([
      this.auth.state(req.headers),
      this.auth.currentUser(req.headers),
    ]);
    return toStatusDto(state, user, this.vault, rootWarning);
  }

  @Public()
  @Get('status')
  @ApiOkResponse({ type: StatusDto })
  async getStatus(@Req() req: Request): Promise<StatusDto> {
    try {
      return await this.status(req);
    } catch (error) {
      throw toHttpException(error, 'Could not read the status');
    }
  }

  @Public()
  @Post('setup')
  @HttpCode(200)
  @ApiOkResponse({ type: StatusDto })
  async setup(
    @Body() body: SetupDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StatusDto> {
    try {
      if (await this.auth.hasUser()) {
        throw new BadRequestException({ error: 'Already set up' });
      }
      await this.vault.setup(body.password);
      const signUp = await this.auth.auth.api.signUpEmail({
        body: {
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          password: body.password,
        },
        asResponse: true,
      });
      if (!signUp.ok) {
        await this.vault.destroy();
        const err = (await signUp.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new BadRequestException({
          error: err.message ?? 'Could not create the user',
        });
      }
      forwardCookies(signUp, res);
      const user = (await signUp.json()) as {
        user: { id: string; name: string; email: string };
      };
      return toStatusDto(
        'needs_account',
        { id: user.user.id, name: user.user.name, email: user.user.email },
        this.vault,
      );
    } catch (error) {
      throw toHttpException(error, 'Could not finish setup');
    }
  }

  @Public()
  @Post('unlock')
  @HttpCode(200)
  @ApiOkResponse({ type: StatusDto })
  async unlock(
    @Body() body: UnlockDto,
    @Req() req: Request,
  ): Promise<StatusDto> {
    try {
      if (!(await this.auth.currentUser(req.headers))) {
        throw new UnauthorizedException({
          error: 'Not signed in',
          state: 'signed_out',
        });
      }
      const wait = this.limiter.retryAfterSec();
      if (wait > 0) {
        throw new HttpException(
          {
            error: `Too many attempts. Try again in ${wait}s.`,
            retryAfterSec: wait,
          },
          429,
        );
      }
      if (!(await this.vault.unlock(body.password))) {
        this.limiter.fail();
        throw new UnauthorizedException({
          error: 'Wrong password',
          state: 'locked',
        });
      }
      this.limiter.success();
      return await this.status(req);
    } catch (error) {
      throw toHttpException(error, 'Could not unlock');
    }
  }

  @AllowWithoutAccount()
  @Post('lock')
  @HttpCode(200)
  @ApiOkResponse({ type: StatusDto })
  async lock(@Req() req: Request): Promise<StatusDto> {
    try {
      this.vault.lock();
      return await this.status(req);
    } catch (error) {
      throw toHttpException(error, 'Could not lock');
    }
  }

  @AllowWithoutAccount()
  @Put('settings/password')
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: boolean }> {
    try {
      await this.vault.changePassword(body.oldPassword, body.newPassword);
      const changed = await this.auth.auth.api.changePassword({
        body: {
          currentPassword: body.oldPassword,
          newPassword: body.newPassword,
          revokeOtherSessions: true,
        },
        headers: fromNodeHeaders(req.headers),
        asResponse: true,
      });
      if (!changed.ok) {
        await this.vault.changePassword(body.newPassword, body.oldPassword);
        const err = (await changed.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new BadRequestException({
          error: err.message ?? 'Could not change the password',
        });
      }
      forwardCookies(changed, res);
      return { ok: true };
    } catch (error) {
      throw toHttpException(error, 'Could not change the password');
    }
  }

  @AllowWithoutAccount()
  @Delete('vault')
  @ApiOkResponse({ type: StatusDto })
  async destroy(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StatusDto> {
    try {
      const signOut = await this.auth.auth.api.signOut({
        headers: fromNodeHeaders(req.headers),
        asResponse: true,
      });
      forwardCookies(signOut, res);
      await this.vault.destroy();
      await this.auth.removeAllUsers();
      return { state: 'setup' };
    } catch (error) {
      throw toHttpException(error, 'Could not delete the stored keys');
    }
  }
}
