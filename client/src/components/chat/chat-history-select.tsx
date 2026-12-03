import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	useConversations,
	useOpenConversation,
} from "@/routes/_lib/api/chat/hook";

export const ChatHistorySelect = () => {
	const { data: conversations } = useConversations();
	const { mutate: openConversation, isPending: isOpening } =
		useOpenConversation();

	if (!conversations?.length) {
		return null;
	}

	return (
		<Select
			value=""
			onValueChange={(id) => openConversation(id)}
			disabled={isOpening}
		>
			<SelectTrigger size="sm" className="w-36">
				<SelectValue placeholder="Past chats" />
			</SelectTrigger>
			<SelectContent>
				{conversations.map((c) => (
					<SelectItem key={c.id} value={c.id}>
						{c.title}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
};
