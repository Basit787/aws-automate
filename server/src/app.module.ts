import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ActionsModule } from './actions/actions.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AwsModule } from './aws/aws.module.js';
import { ChatModule } from './chat/chat.module.js';
import { DatabaseModule } from './database/database.module.js';
import { DocsModule } from './docs/docs.module.js';
import { FilesModule } from './files/files.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { configSchema } from './schema.js';
import { TerminalModule } from './terminal/terminal.module.js';
import { VaultModule } from './vault/vault.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: configSchema,
      envFilePath: '.env',
    }),
    DatabaseModule,
    AwsModule,
    VaultModule,
    AuthModule,
    PermissionsModule,
    ActionsModule,
    ChatModule,
    TerminalModule,
    FilesModule,
    DocsModule,
  ],
})
export class AppModule {}
