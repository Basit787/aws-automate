import { useAppForm } from '@/components/form/app-form';
import { useChatStore } from '@/routes/_lib/stores/chat-store';

export const ChatComposer = () => {
  const streaming = useChatStore((s) => s.streaming);
  const send = useChatStore((s) => s.send);

  const form = useAppForm({
    defaultValues: { text: '' },
    onSubmit: ({ value, formApi }) => {
      if (!value.text.trim()) {
        return;
      }
      send(value.text.trim());
      formApi.reset();
    },
  });

  return (
    <form
      className="space-y-2 border-t p-3"
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      onKeyDown={(e) => {
        if (
          e.key === 'Enter' &&
          !e.shiftKey &&
          e.target instanceof HTMLTextAreaElement
        ) {
          e.preventDefault();
          form.handleSubmit();
        }
      }}
    >
      <form.AppField name="text">
        {(field) => (
          <field.TextareaField
            label="Message"
            rows={3}
            mono={false}
            placeholder="e.g. create an S3 bucket called my-logs-2026"
          />
        )}
      </form.AppField>
      <div className="flex justify-end">
        <form.AppForm>
          <form.SubmitButton label="Send" loading={streaming} />
        </form.AppForm>
      </div>
    </form>
  );
};
