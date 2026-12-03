import { Module } from '@nestjs/common';
import { PRISMA, type Prisma } from '../database/prisma.js';
import { PermissionsController } from './permissions.controller.js';
import { PermissionsService } from './permissions.service.js';
import { NoopSnapshotRepository } from './repositories/noop-snapshot.repository.js';
import { PrismaSnapshotRepository } from './repositories/prisma-snapshot.repository.js';
import { SnapshotRepository } from './repositories/snapshot.repository.js';

@Module({
  controllers: [PermissionsController],
  providers: [
    {
      provide: SnapshotRepository,
      inject: [PRISMA],
      useFactory: (prisma: Prisma): SnapshotRepository => (prisma ? new PrismaSnapshotRepository(prisma) : new NoopSnapshotRepository()),
    },
    PermissionsService,
  ],
  exports: [PermissionsService],
})
export class PermissionsModule {}
