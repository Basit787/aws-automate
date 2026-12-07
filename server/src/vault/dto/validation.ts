export const REGION_PATTERN = /^[a-z]{2}(-gov)?-[a-z]+-\d$/;
export const KEY_ID_PATTERN = /^[A-Z0-9]{16,128}$/;
export const MIN_PASSWORD = 8;
export const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const AZURE_LOCATION_PATTERN = /^[a-z]+[a-z0-9]*$/;
/** an AWS region or an Azure location; VaultService checks it against the account's provider */
export const ANY_REGION_PATTERN = /^([a-z]{2}(-gov)?-[a-z]+-\d|[a-z]+[a-z0-9]*)$/;

/** Provider-specific checks the DTO decorators can't express; returns an error message or null. */
export function accountInputError(provider: string, input: { accessKeyId?: string; region?: string }): string | null {
  if (provider !== 'azure') {
    return input.region !== undefined && !REGION_PATTERN.test(input.region) ? 'region: not a valid AWS region' : null;
  }
  if (input.accessKeyId !== undefined && !GUID_PATTERN.test(input.accessKeyId)) {
    return 'accessKeyId: not a valid Azure client ID';
  }
  if (input.region !== undefined && !AZURE_LOCATION_PATTERN.test(input.region)) {
    return 'region: not a valid Azure location';
  }
  return null;
}
