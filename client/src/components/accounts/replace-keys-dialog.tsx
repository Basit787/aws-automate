import { AppDialog } from "@/components/common/app-dialog";
import { useAppForm } from "@/components/form/app-form";
import type { AccountView } from "@/lib/types";
import { useReplaceAccountKeys } from "@/routes/_lib/api/accounts/hook";

type ReplaceKeysDialogProps = { account: AccountView; onClose: () => void };

export const ReplaceKeysDialog = ({
	account,
	onClose,
}: ReplaceKeysDialogProps) => {
	const { mutate: replaceKeys, isPending: isReplacing } =
		useReplaceAccountKeys();

	const form = useAppForm({
		defaultValues: { accessKeyId: "", secretAccessKey: "" },
		onSubmit: ({ value, formApi }) => {
			replaceKeys(
				{
					id: account.id,
					accessKeyId: value.accessKeyId.trim(),
					secretAccessKey: value.secretAccessKey.trim(),
				},
				{
					onSuccess: () => {
						formApi.reset();
						onClose();
					},
				},
			);
		},
	});

	return (
		<AppDialog
			title={`Replace keys for ${account.name}`}
			description={`Current key ${account.maskedKeyId}`}
			onClose={onClose}
		>
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<form.AppField
					name="accessKeyId"
					validators={{
						onChange: ({ value }) => (value.trim() ? undefined : "Required"),
					}}
				>
					{(field) => (
						<field.TextField label="New access key ID" placeholder="AKIA…" />
					)}
				</form.AppField>
				<form.AppField
					name="secretAccessKey"
					validators={{
						onChange: ({ value }) => (value.trim() ? undefined : "Required"),
					}}
				>
					{(field) => <field.PasswordField label="New secret access key" />}
				</form.AppField>
				<form.AppForm>
					<form.SubmitButton label="Verify and save" loading={isReplacing} />
				</form.AppForm>
			</form>
		</AppDialog>
	);
};
