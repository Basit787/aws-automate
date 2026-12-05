import { Loader2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useFormContext } from './context/use-form-context';

type SubmitButtonProps = {
  label: string;
  loading?: boolean;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
};

export const SubmitButton = ({
  label,
  loading = false,
  variant = 'default',
  disabled = false,
}: SubmitButtonProps) => {
  const form = useFormContext();

  return (
    <form.Subscribe selector={(s) => s.canSubmit}>
      {(canSubmit) => (
        <Button
          type="submit"
          variant={variant}
          disabled={!canSubmit || loading || disabled}
        >
          {loading && <Loader2Icon className="animate-spin" />}
          {label}
        </Button>
      )}
    </form.Subscribe>
  );
};
