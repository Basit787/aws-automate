import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_ACCOUNT = 'aa_allow_without_account';

// signed in and unlocked, but no AWS account saved yet (first-run onboarding)
export const AllowWithoutAccount = () => SetMetadata(ALLOW_WITHOUT_ACCOUNT, true);
