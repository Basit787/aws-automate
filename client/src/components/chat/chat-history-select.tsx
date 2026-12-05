import { AppSelect } from '@/components/common/app-select';
import {
  useConversations,
  useOpenConversation,
} from '@/routes/_lib/api/chat/hook';

export const ChatHistorySelect = () => {
  const { data: conversations } = useConversations();
  const { mutate: openConversation, isPending: isOpening } =
    useOpenConversation();

  if (!conversations?.length) {
    return null;
  }

  return (
    <AppSelect
      value=""
      options={conversations.map((c) => ({ value: c.id, label: c.title }))}
      onChange={(id) => openConversation(id)}
      disabled={isOpening}
      placeholder="Past chats"
      size="sm"
      className="w-36"
    />
  );
};
