import { Global, Module } from '@nestjs/common';
import { CliRunner } from './cli-runner.js';

@Global()
@Module({
  providers: [CliRunner],
  exports: [CliRunner],
})
export class AwsModule {}
