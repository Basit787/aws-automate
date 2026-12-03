import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import path from 'node:path';
import { AwsModule } from '../aws/aws.module.js';
import { PRISMA, type Prisma } from '../database/prisma.js';
import { FileVaultRepository } from './repositories/file-vault.repository.js';
import { PrismaVaultRepository } from './repositories/prisma-vault.repository.js';
import { VaultRepository } from './repositories/vault.repository.js';
import { AccountsController } from './accounts.controller.js';
import { VaultService } from './vault.service.js';

@Global()
@Module({
  imports: [AwsModule],
  controllers: [AccountsController],
  providers: [
    {
      provide: VaultRepository,
      inject: [ConfigService, PRISMA],
      useFactory: async (config: ConfigService, prisma: Prisma): Promise<VaultRepository> => {
        if (!prisma) {
          return new FileVaultRepository(path.resolve(config.getOrThrow<string>('DATA_DIR')));
        }
        const repository = new PrismaVaultRepository(prisma);
        await repository.load();
        return repository;
      },
    },
    VaultService,
  ],
  exports: [VaultService],
})
export class VaultModule {}
