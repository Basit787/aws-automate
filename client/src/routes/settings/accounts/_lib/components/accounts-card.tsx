import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";

import { AppCard } from "@/components/common/app-card";
import { type Column, DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AccountView } from "@/lib/types";
import { useActivateAccount } from "@/routes/_lib/api/accounts/hook";
import {
	type AccountDialogKind,
	useAccountDialogStore,
} from "@/routes/_lib/stores/account-dialog-store";

type AccountsCardProps = { accounts: AccountView[] };

const columns: Column<AccountView>[] = [
	{
		key: "name",
		header: "Name",
		render: (a) => (
			<span className="flex items-center gap-2 font-sans text-sm">
				{a.name}
				{a.active && <Badge>active</Badge>}
				{a.endpointUrl && <Badge variant="outline">local</Badge>}
			</span>
		),
	},
	{
		key: "account",
		header: "AWS account",
		render: (a) => a.identity?.account ?? "keys invalid",
	},
	{ key: "maskedKeyId", header: "Key" },
	{ key: "region", header: "Region" },
];

export const AccountsCard = ({ accounts }: AccountsCardProps) => {
	const { mutate: activate, isPending: isSwitching } = useActivateAccount();
	const openDialog = useAccountDialogStore((s) => s.open);

	const rowActions = () => {
		const dialogActions: {
			label: string;
			kind: AccountDialogKind;
			hidden: boolean;
			className: string;
		}[] = [
			{ label: "View", kind: "view", hidden: false, className: "" },
			{ label: "Edit", kind: "edit", hidden: false, className: "" },
			{ label: "Keys", kind: "keys", hidden: false, className: "" },
			{
				label: "Remove",
				kind: "remove",
				hidden: accounts.length === 1,
				className: "text-destructive",
			},
		];
		return dialogActions.filter((a) => !a.hidden);
	};

	return (
		<AppCard
			title="AWS accounts"
			description="Plans always run in the account they were prepared for."
			action={
				<Button asChild size="sm">
					<Link to="/settings/accounts/new">
						<PlusIcon />
						Add account
					</Link>
				</Button>
			}
		>
			<DataTable
				columns={columns}
				rows={accounts}
				getRowId={(a) => a.id}
				emptyText="No accounts"
				rowActions={(account) => (
					<>
						{!account.active && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => activate(account.id)}
								disabled={isSwitching}
							>
								Use
							</Button>
						)}
						{rowActions().map((action) => (
							<Button
								key={action.label}
								variant="ghost"
								size="sm"
								className={action.className}
								onClick={() => openDialog(action.kind, account)}
							>
								{action.label}
							</Button>
						))}
					</>
				)}
			/>
		</AppCard>
	);
};
