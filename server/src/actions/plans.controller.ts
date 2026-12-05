import { Controller, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { toHttpException } from '../common/http/to-http-exception.js';
import { openSse } from '../common/sse/sse.js';
import { ActionsService } from './actions.service.js';
import { toBundleDto } from './parsers/api.parser.js';
import { PlanStore } from './plan-store.js';

@ApiTags('plans')
@Controller('plans')
export class PlansController {
  constructor(
    private readonly actions: ActionsService,
    private readonly plans: PlanStore,
  ) {}

  @Post(':id/approve')
  async approve(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const bundle = this.plans.take(id);
    if (!bundle) {
      res.status(404).json({ error: 'Plan not found or already used' });
      return;
    }
    const sse = openSse(res);
    try {
      for (const [index, item] of bundle.items.entries()) {
        const result = await this.actions.execute(item.plan, (e) =>
          sse.send('step', { index, ...e }),
        );
        if (result.status === 'needs_approval') {
          const next = this.plans.create([{ plan: result.plan }]);
          sse.send('plan', {
            reason:
              'Something changed since you approved; please review again.',
            bundle: toBundleDto(next),
          });
          break;
        }
        sse.send('result', {
          index,
          status: result.status,
          summary: result.status === 'ok' ? result.summary : undefined,
          error: result.status === 'error' ? result.error : undefined,
        });
        if (result.status === 'error') {
          break;
        }
      }
    } catch (error) {
      sse.send('error', {
        error:
          error instanceof Error ? error.message : 'Could not run the plan',
      });
    } finally {
      sse.send('done', {});
      sse.end();
    }
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(@Param('id') id: string): { ok: boolean } {
    try {
      for (const item of this.plans.take(id)?.items ?? []) {
        item.plan.cleanup?.().catch(() => undefined);
      }
      return { ok: true };
    } catch (error) {
      throw toHttpException(error, 'Could not reject the plan');
    }
  }
}
