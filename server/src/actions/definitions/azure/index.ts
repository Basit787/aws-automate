import type { Action } from '../../types.js';
import { containerAppDeployGithub, containerAppDeployImage } from './containerapps.js';
import { azureFallbackAction } from './fallback.js';
import { azureListActions } from './lists.js';
import { azureResourceActions } from './resources.js';

export const azureActions: Action[] = [
  ...azureListActions,
  ...azureResourceActions,
  containerAppDeployImage,
  containerAppDeployGithub,
  azureFallbackAction,
];
