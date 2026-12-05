import type { Secrets } from '../types.js';

const KEY_ID = /(AKIA|ASIA)[A-Z0-9]{16}/g;

// real AWS secret keys are 40 characters; short dummy secrets (e.g. "test" for Floci/LocalStack)
// are not sensitive and would otherwise corrupt ordinary words like "test-bucket"
const MIN_SECRET_LENGTH = 16;

/** Remove the secret key and any access key IDs from text before it leaves the runner. */
export function scrub(text: string, secrets?: Pick<Secrets, 'secretAccessKey'>): string {
  let out = text;
  if (secrets?.secretAccessKey && secrets.secretAccessKey.length >= MIN_SECRET_LENGTH) {
    out = out.split(secrets.secretAccessKey).join('[redacted]');
  }
  return out.replace(KEY_ID, '[redacted]');
}
