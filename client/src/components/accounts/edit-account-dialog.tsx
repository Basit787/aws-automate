import { AppDialog } from "@/components/common/app-dialog";
import { useAppForm } from "@/components/form/app-form";
import { REGIONS } from "@/lib/regions";
import type { AccountView } from "@/lib/types";
import { useUpdateAccount } from "@/routes/_lib/api/accounts/hook";

type EditAccountDialogProps = { account: AccountView; onClose: () => void };

export const EditAccountDialog = ({
	account,
	onClose,
}: EditAccountDialogProps) => {
	const { mutate: updateAccount, isPending: isSaving } = useUpdateAccount();

	const form = useAppForm({
		defaultValues: {
			name: account.name,
			region: account.region,
			endpointUrl: account.endpointUrl ?? "",
		},
		onSubmit: ({ value }) => {
			updateAccount(
				{
					id: account.id,
					name: value.name.trim(),
					region: value.region,
					endpointUrl: value.endpointUrl.trim(),
				},
				{
					onSuccess: () => {
						onClose();
					},
				},
			);
		},
	});

	return (
		<AppDialog title={`Edit ${account.name}`} onClose={onClose}>
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<form.AppField
					name="name"
					validators={{
						onChange: ({ value }) => (value.trim() ? undefined : "Required"),
					}}
				>
					{(field) => <field.TextField label="Account name" />}
				</form.AppField>
				<form.AppField name="region">
					{(field) => (
						<field.SelectField label="Default region" options={REGIONS} />
					)}
				</form.AppField>
				<form.AppField name="endpointUrl">
					{(field) => (
						<field.TextField
							label="Endpoint URL"
							hint="empty for real AWS"
							placeholder="http://host.docker.internal:4566"
						/>
					)}
				</form.AppField>
				<form.AppForm>
					<form.SubmitButton label="Save" loading={isSaving} />
				</form.AppForm>
			</form>
		</AppDialog>
	);
};
