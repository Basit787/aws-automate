import type { Level, PermissionMap } from '@/types';

export function visibleServices(map: PermissionMap): string[] {
  return Object.keys(map.services).filter(
    (s) => map.services[s].view !== 'denied',
  );
}

export function buttonState(
  map: PermissionMap,
  service: string,
  level: Level,
): 'show' | 'warn' | 'hide' {
  const d = map.services[service]?.[level];
  if (d === 'allowed') return 'show';
  if (d === 'unknown') return 'warn';
  return 'hide';
}
