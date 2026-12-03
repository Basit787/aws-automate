import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Plan, PlanBundle } from './types.js';

const TTL_MS = 30 * 60 * 1000;

@Injectable()
export class PlanStore {
  private readonly bundles = new Map<string, PlanBundle>();

  create(items: { toolUseId?: string; plan: Plan }[]): PlanBundle {
    this.gc();
    const bundle: PlanBundle = { id: randomUUID(), items, createdAt: Date.now() };
    this.bundles.set(bundle.id, bundle);
    return bundle;
  }

  /** One-shot: a bundle can be approved or rejected only once. */
  take(id: string): PlanBundle | undefined {
    const b = this.bundles.get(id);
    this.bundles.delete(id);
    return b;
  }

  clear(): void {
    for (const b of this.bundles.values()) for (const i of b.items) i.plan.cleanup?.().catch(() => undefined);
    this.bundles.clear();
  }

  private gc(): void {
    const cutoff = Date.now() - TTL_MS;
    for (const [id, b] of this.bundles) {
      if (b.createdAt < cutoff) {
        for (const i of b.items) i.plan.cleanup?.().catch(() => undefined);
        this.bundles.delete(id);
      }
    }
  }
}
