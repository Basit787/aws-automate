import { WebhookIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const apigatewaySpec: ServiceSpec = {
  ...listOnly('API Gateway REST APIs', ['id', 'name', 'created']),
  icon: WebhookIcon,
};
