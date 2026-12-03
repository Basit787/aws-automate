import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";

import { useChangePassword } from "../api/hook";

export const PasswordForm = () => {
	const { mutate: changePassword, isPending: isChanging } = useChangePassword();

	const form = useAppForm({
		defaultValues: { oldPassword: "", newPassword: "" },
		onSubmit: ({ value, formApi }) => {
			changePassword(value, {
				onSuccess: () => {
					formApi.reset();
				},
			});
		},
	});

	return (
		<AppCard title="Master password">
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<form.AppField
					name="oldPassword"
					validators={{
						onChange: ({ value }) => (value ? undefined : "Required"),
					}}
				>
					{(field) => (
						<field.PasswordField
							label="Current password"
							autoComplete="current-password"
						/>
					)}
				</form.AppField>
				<form.AppField
					name="newPassword"
					validators={{
						onChange: ({ value }) =>
							value.length < 8 ? "At least 8 characters" : undefined,
					}}
				>
					{(field) => (
						<field.PasswordField
							label="New password"
							autoComplete="new-password"
						/>
					)}
				</form.AppField>
				<form.AppForm>
					<form.SubmitButton label="Change password" loading={isChanging} />
				</form.AppForm>
			</form>
		</AppCard>
	);
};
