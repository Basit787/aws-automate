import { createFileRoute } from "@tanstack/react-router";

import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";

import { useUnlock } from "./_lib/api/hook";

export const Route = createFileRoute("/unlock/")({ component: Unlock });

function Unlock() {
	const { mutate: unlock, isPending: isUnlocking } = useUnlock();

	const form = useAppForm({
		defaultValues: { password: "" },
		onSubmit: ({ value, formApi }) => {
			unlock(value.password, {
				onSuccess: () => {
					formApi.reset();
				},
			});
		},
	});

	return (
		<div className="mx-auto max-w-lg py-10">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<AppCard
					title="Unlock"
					description={
						<>
							The server restarted. Enter your password to decrypt your AWS keys
							into memory.
						</>
					}
					contentClassName="space-y-4"
				>
					<form.AppField
						name="password"
						validators={{
							onChange: ({ value }) => (value ? undefined : "Required"),
						}}
					>
						{(field) => (
							<field.PasswordField
								label="Password"
								autoComplete="current-password"
								autoFocus
							/>
						)}
					</form.AppField>
					<form.AppForm>
						<form.SubmitButton label="Unlock" loading={isUnlocking} />
					</form.AppForm>
				</AppCard>
			</form>
		</div>
	);
}
