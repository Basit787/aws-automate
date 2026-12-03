import type { PrismaClient } from '@prisma/client';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { MIN_PASSWORD } from '../vault/dto/validation.js';

export type MemoryDb = { user: unknown[]; session: unknown[]; account: unknown[]; verification: unknown[] };

type CreateAuthOptions = {
  prisma: PrismaClient | null;
  memoryDb: MemoryDb;
  secret: string;
  baseURL: string;
  onSignIn: (password: string) => Promise<void>;
  onSignOut: () => void;
};

// sign-up and password changes from the browser go through /api/setup and /api/settings/password,
// which also create / re-encrypt the AWS key vault with the same password
const SERVER_ONLY_PATHS = ['/sign-up/email', '/change-password', '/update-user', '/delete-user', '/change-email'];

export const createAuth = ({ prisma, memoryDb, secret, baseURL, onSignIn, onSignOut }: CreateAuthOptions) =>
  betterAuth({
    secret,
    baseURL,
    basePath: '/api/auth',
    trustedOrigins: [baseURL, 'http://localhost:3000', 'http://127.0.0.1:3000'],
    database: prisma ? prismaAdapter(prisma, { provider: 'postgresql' }) : memoryAdapter(memoryDb),
    emailAndPassword: { enabled: true, minPasswordLength: MIN_PASSWORD, autoSignIn: true },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    advanced: { defaultCookieAttributes: { httpOnly: true, sameSite: 'strict', secure: false } },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.request && SERVER_ONLY_PATHS.includes(ctx.path)) {
          throw new APIError('FORBIDDEN', { message: 'Not available here' });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/sign-in/email' && ctx.context.newSession) {
          await onSignIn((ctx.body as { password: string }).password);
        }
        if (ctx.path === '/sign-out') {
          onSignOut();
        }
      }),
    },
  });

export type Auth = ReturnType<typeof createAuth>;
