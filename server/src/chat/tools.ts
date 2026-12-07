import { z } from 'zod';
import type { Action } from '../actions/types.js';
import type { ToolSpec } from './llm/llm.types.js';

export const buildToolSpecs = (actions: Action[]): ToolSpec[] =>
  actions.map((a) => ({
    name: a.id,
    description: `${a.description}${a.mutating ? ' (Changes the cloud: the user must approve a plan before it runs.)' : ''}`,
    inputSchema: z.toJSONSchema(a.inputSchema, { io: 'input' }) as Record<string, unknown>,
  }));
