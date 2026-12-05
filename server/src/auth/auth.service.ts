import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingHttpHeaders } from 'node:http';
import { PRISMA, type Prisma } from '../database/prisma.js';
import { VaultService } from '../vault/vault.service.js';
import { type Auth, type MemoryDb, createAuth } from './better-auth.js';
import type { AppState, AppUser } from './types/auth.types.js';
import { toServiceError } from '../common/errors/to-service-error.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly memoryDb: MemoryDb = {
    user: [],
    session: [],
    account: [],
    verification: [],
  };
  readonly auth: Auth;

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    config: ConfigService,
    private readonly vault: VaultService,
  ) {
    this.auth = createAuth({
      prisma,
      memoryDb: this.memoryDb,
      secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
      baseURL: config.getOrThrow<string>('BETTER_AUTH_URL'),
      onSignIn: async (password) => {
        if (
          this.vault.state() === 'locked' &&
          !(await this.vault.unlock(password))
        ) {
          this.logger.warn(
            'Signed in, but the password did not decrypt the AWS key vault',
          );
        }
      },
      onSignOut: () => {
        this.vault.lock();
      },
    });
  }

  async hasUser(): Promise<boolean> {
    try {
      if (this.prisma) {
        return (await this.prisma.user.count()) > 0;
      }
      return this.memoryDb.user.length > 0;
    } catch (error) {
      throw toServiceError(error, 'Could not has user');
    }
  }

  async removeAllUsers(): Promise<void> {
    try {
      if (this.prisma) {
        await this.prisma.user.deleteMany();
        return;
      }
      for (const table of Object.values(this.memoryDb)) {
        table.length = 0;
      }
    } catch (error) {
      throw toServiceError(error, 'Could not remove all users');
    }
  }

  async currentUser(headers: IncomingHttpHeaders): Promise<AppUser | null> {
    try {
      const session = await this.auth.api.getSession({
        headers: fromNodeHeaders(headers),
      });
      return session
        ? {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
          }
        : null;
    } catch (error) {
      throw toServiceError(error, 'Could not current user');
    }
  }

  async state(headers: IncomingHttpHeaders): Promise<AppState> {
    try {
      if (this.vault.state() === 'setup' || !(await this.hasUser())) {
        return 'setup';
      }
      if (!(await this.currentUser(headers))) {
        return 'signed_out';
      }
      if (this.vault.state() !== 'unlocked') {
        return 'locked';
      }
      return this.vault.hasAccounts() ? 'unlocked' : 'needs_account';
    } catch (error) {
      throw toServiceError(error, 'Could not state');
    }
  }
}
