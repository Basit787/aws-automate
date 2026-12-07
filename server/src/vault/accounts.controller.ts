import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AllowWithoutAccount } from '../auth/allow-without-account.decorator.js';
import { toHttpException } from '../common/http/to-http-exception.js';
import { AddAccountDto } from './dto/add-account.dto.js';
import { ReplaceKeysDto } from './dto/replace-keys.dto.js';
import { AccountDto, VaultStateDto } from './dto/status.dto.js';
import { UpdateAccountDto } from './dto/update-account.dto.js';
import { toAccountViews, toVaultStateDto } from './parsers/api.parser.js';
import { VaultService } from './vault.service.js';

@ApiTags('accounts')
@Controller('accounts')
export class AccountsController {
  constructor(private readonly vault: VaultService) {}

  @Get()
  @ApiOkResponse({ type: [AccountDto] })
  list(): AccountDto[] {
    try {
      return toAccountViews(this.vault);
    } catch (error) {
      throw toHttpException(error, 'Could not list the accounts');
    }
  }

  @AllowWithoutAccount()
  @Post()
  @HttpCode(200)
  @ApiOkResponse({ type: VaultStateDto })
  async add(@Body() body: AddAccountDto): Promise<VaultStateDto> {
    try {
      const { identity } = await this.vault.addAccount({
        provider: body.provider,
        tenantId: body.tenantId?.trim(),
        subscriptionId: body.subscriptionId?.trim(),
        name: body.name.trim(),
        accessKeyId: body.accessKeyId.trim(),
        secretAccessKey: body.secretAccessKey.trim(),
        region: body.region,
        endpointUrl: body.endpointUrl?.trim() || undefined,
      });
      return toVaultStateDto(
        this.vault,
        identity.type === 'root' && !body.endpointUrl,
      );
    } catch (error) {
      throw toHttpException(error, 'Could not add the account');
    }
  }

  @Patch(':id')
  @ApiOkResponse({ type: VaultStateDto })
  async update(
    @Param('id') id: string,
    @Body() body: UpdateAccountDto,
  ): Promise<VaultStateDto> {
    try {
      await this.vault.updateAccount(id, {
        name: body.name?.trim(),
        region: body.region,
        endpointUrl: body.endpointUrl?.trim(),
      });
      return toVaultStateDto(this.vault);
    } catch (error) {
      throw toHttpException(error, 'Could not update the account');
    }
  }

  @Put(':id/keys')
  @ApiOkResponse({ type: VaultStateDto })
  async replaceKeys(
    @Param('id') id: string,
    @Body() body: ReplaceKeysDto,
  ): Promise<VaultStateDto> {
    try {
      const identity = await this.vault.replaceKeys(
        id,
        body.accessKeyId.trim(),
        body.secretAccessKey.trim(),
      );
      return toVaultStateDto(this.vault, identity.type === 'root');
    } catch (error) {
      throw toHttpException(error, 'Could not replace the keys');
    }
  }

  @Post(':id/activate')
  @HttpCode(200)
  @ApiOkResponse({ type: VaultStateDto })
  async activate(@Param('id') id: string): Promise<VaultStateDto> {
    try {
      await this.vault.activate(id);
      return toVaultStateDto(this.vault);
    } catch (error) {
      throw toHttpException(error, 'Could not switch the account');
    }
  }

  @Delete(':id')
  @ApiOkResponse({ type: VaultStateDto })
  async remove(@Param('id') id: string): Promise<VaultStateDto> {
    try {
      await this.vault.removeAccount(id);
      return toVaultStateDto(this.vault);
    } catch (error) {
      throw toHttpException(error, 'Could not remove the account');
    }
  }
}
