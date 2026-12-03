import path from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PRISMA, type Prisma } from '../database/prisma.js';
import { PermissionsModule } from '../permissions/permissions.module.js';
import { ActionsController } from './actions.controller.js';
import { ActionsService } from './actions.service.js';
import { PlanStore } from './plan-store.js';
import { PlansController } from './plans.controller.js';
import { AuditRepository } from './repositories/audit.repository.js';
import { FileAuditRepository } from './repositories/file-audit.repository.js';
import { PrismaAuditRepository } from './repositories/prisma-audit.repository.js';

@Module({
  imports: [PermissionsModule],
  controllers: [ActionsController, PlansController],
  providers: [
    {
      provide: AuditRepository,
      inject: [ConfigService, PRISMA],
      useFactory: (config: ConfigService, prisma: Prisma): AuditRepository =>
        prisma ? new PrismaAuditRepository(prisma) : new FileAuditRepository(path.resolve(config.getOrThrow<string>('DATA_DIR'))),
    },
    PlanStore,
    ActionsService,
  ],
  exports: [ActionsService, PlanStore, AuditRepository],
})
export class ActionsModule {}
