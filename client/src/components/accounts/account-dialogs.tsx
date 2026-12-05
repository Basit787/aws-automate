import { useAccountDialogStore } from '@/routes/_lib/stores/account-dialog-store';

import { AccountDetailsDialog } from './account-details-dialog';
import { EditAccountDialog } from './edit-account-dialog';
import { RemoveAccountDialog } from './remove-account-dialog';
import { ReplaceKeysDialog } from './replace-keys-dialog';

export const AccountDialogs = () => {
  const dialog = useAccountDialogStore((s) => s.dialog);
  const close = useAccountDialogStore((s) => s.close);

  if (!dialog) {
    return null;
  }
  if (dialog.kind === 'view') {
    return <AccountDetailsDialog account={dialog.account} onClose={close} />;
  }
  if (dialog.kind === 'edit') {
    return <EditAccountDialog account={dialog.account} onClose={close} />;
  }
  if (dialog.kind === 'keys') {
    return <ReplaceKeysDialog account={dialog.account} onClose={close} />;
  }
  return <RemoveAccountDialog account={dialog.account} onClose={close} />;
};
