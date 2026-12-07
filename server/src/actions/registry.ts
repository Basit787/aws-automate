import { providerOfService } from '../permissions/catalog.js';
import type { PermissionMap } from '../permissions/lib/derive.js';
import { azureActions } from './definitions/azure/index.js';
import { dataServiceActions } from './definitions/data-services.js';
import { deployGithub } from './definitions/deploy-github.js';
import { ec2Actions } from './definitions/ec2.js';
import { ecsActions } from './definitions/ecs.js';
import { fallbackAction } from './definitions/fallback.js';
import { iamActions } from './definitions/iam.js';
import { identityActions } from './definitions/identity.js';
import { lambdaActions } from './definitions/lambda.js';
import { s3Actions } from './definitions/s3.js';
import { serviceListActions } from './definitions/service-lists.js';
import type { Action } from './types.js';

export const ALL_ACTIONS: Action[] = [
  ...identityActions,
  ...s3Actions,
  ...ec2Actions,
  ...lambdaActions,
  ...ecsActions,
  deployGithub,
  ...dataServiceActions,
  ...iamActions,
  ...serviceListActions,
  fallbackAction,
  ...azureActions,
];

const BY_ID = new Map(ALL_ACTIONS.map((a) => [a.id, a]));

export function getAction(id: string): Action | undefined {
  return BY_ID.get(id);
}

/** IAM actions this action needs that the permission map says are denied. */
export function actionProvider(action: Action): string {
  return action.provider ?? providerOfService(action.service);
}

export function missingPermissions(action: Action, map: PermissionMap): string[] {
  const provider = actionProvider(action);
  if (provider !== 'any' && provider !== (map.provider ?? 'aws')) return [`a ${provider} account (the active account is ${map.provider ?? 'aws'})`];
  if (action.alwaysAvailable) return [];
  const missing = action.iamActions.filter((a) => map.actions[a] === 'denied');
  if (map.services[action.service]?.[action.level] === 'denied' && !missing.length) {
    missing.push(`${action.service} ${action.level} permission`);
  }
  return missing;
}

export function availableFor(map: PermissionMap): Action[] {
  return ALL_ACTIONS.filter((a) => missingPermissions(a, map).length === 0);
}
