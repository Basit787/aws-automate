import { AppAlert } from '@/components/common/app-alert';
import { AppDialog } from '@/components/common/app-dialog';
import { Button } from '@/components/ui/button';
import { useRemoveAccount } from '@/routes/_lib/api/accounts/hook';
import type { AccountView } from '@/types';

type RemoveAccountDialogProps = { account: AccountView; onClose: () => void };

export const RemoveAccountDialog = ({
  account,
  onClose,
}: RemoveAccountDialogProps) => {
  const { mutate: removeAccount, isPending: isRemoving } = useRemoveAccount();

  const confirmRemove = () => {
    removeAccount(account.id, {
      onSuccess: () => {
        onClose();
      },
    });
  };

  return (
    <AppDialog title={`Remove ${account.name}?`} onClose={onClose}>
      <AppAlert tone="destructive">
        This deletes the stored keys for {account.name} from this machine.
        Nothing in the cloud account itself changes.
      </AppAlert>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={confirmRemove}
          disabled={isRemoving}
        >
          Remove account
        </Button>
      </div>
    </AppDialog>
  );
};
