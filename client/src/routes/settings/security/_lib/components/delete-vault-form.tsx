import { AppAlert } from "@/components/common/app-alert";
import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";

import { useDeleteVault } from "../api/hook";

export const DeleteVaultForm = () => {
	const { mutate: deleteVault, isPending: isDeleting } = useDeleteVault();

	const form = useAppForm({
		defaultValues: { confirm: "" },
		onSubmit: () => {
			deleteVault();
		},
	});

	return (
		<AppCard title="Delete stored keys" contentClassName="space-y-3">
			<AppAlert tone="destructive">
				This deletes the encrypted key file from this machine. Your AWS account
				is not touched. You'll go back to setup.
			</AppAlert>
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<form.AppField
					name="confirm"
					validators={{
						onChange: ({ value }) =>
							value === "DELETE" ? undefined : "Type DELETE to confirm",
					}}
				>
					{(field) => (
						<field.TextField
							label="Confirm"
							placeholder="Type DELETE to confirm"
						/>
					)}
				</form.AppField>
				<form.AppForm>
					<form.SubmitButton
						label="Delete"
						variant="destructive"
						loading={isDeleting}
					/>
				</form.AppForm>
			</form>
		</AppCard>
	);
};
