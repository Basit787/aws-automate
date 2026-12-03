import { PrismaClient } from '@prisma/client';

export const PRISMA = Symbol('PRISMA');

export type Prisma = PrismaClient | null;
