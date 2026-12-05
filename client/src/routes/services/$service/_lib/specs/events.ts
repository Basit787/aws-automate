import { CalendarClockIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const eventsSpec: ServiceSpec = {
  icon: CalendarClockIcon,
  ...listOnly('EventBridge event buses', ['name', 'arn']),
  create: [
    {
      actionId: 'events_create_event_bus',
      label: 'Create event bus',
      level: 'create',
      fields: [{ name: 'name', label: 'Event bus name', type: 'text' }],
    },
  ],
  row: [
    {
      actionId: 'events_delete_event_bus',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
      when: (r) => r.name !== 'default',
    },
  ],
};
