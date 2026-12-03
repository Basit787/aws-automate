import { Global, Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { PRISMA, type Prisma } from './prisma.js';

@Global()
@Module({
  providers: [
    {
      provide: PRISMA,
      inject: [ConfigService],
      useFactory: async (config: ConfigService): Promise<Prisma> => {
        if (!config.get<string>('DATABASE_URL')) {
          return null;
        }
        const client = new PrismaClient();
        await client.$connect();
        return client;
      },
    },
  ],
  exports: [PRISMA],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma?.$disconnect();
  }
}
