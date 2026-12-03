import { createFileRoute, Link } from "@tanstack/react-router";

import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";

import { useSetup } from "./_lib/api/hook";

export const Route = createFileRoute("/setup/")({ component: Setup });

function Setup() {
	const { mutate: saveSetup, isPending: isSaving } = useSetup();

	const form = useAppForm({
		defaultValues: { name: "", email: "", password: "", confirm: "" },
		onSubmit: ({ value, formApi }) => {
			saveSetup(
				{
					name: value.name.trim(),
					email: value.email.trim(),
					password: value.password,
				},
				{
					onSuccess: () => {
						formApi.reset();
					},
				},
			);
		},
	});

	return (
		<div className="mx-auto max-w-md px-4 py-16">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<AppCard
					title="Create your login"
					description="One login for this machine. Your password also encrypts the AWS keys you add next."
				>
					<form.AppField
						name="name"
						validators={{
							onChange: ({ value }) => (value.trim() ? undefined : "Required"),
						}}
					>
						{(field) => <field.TextField label="Name" autoComplete="name" />}
					</form.AppField>
					<form.AppField
						name="email"
						validators={{
							onChange: ({ value }) =>
								value.includes("@") ? undefined : "Enter a valid email",
						}}
					>
						{(field) => <field.TextField label="Email" autoComplete="email" />}
					</form.AppField>
					<form.AppField
						name="password"
						validators={{
							onChange: ({ value }) =>
								value.length < 8 ? "At least 8 characters" : undefined,
						}}
					>
						{(field) => (
							<field.PasswordField
								label="Password"
								hint="at least 8 characters"
								autoComplete="new-password"
							/>
						)}
					</form.AppField>
					<form.AppField
						name="confirm"
						validators={{
							onChangeListenTo: ["password"],
							onChange: ({ value, fieldApi }) =>
								value !== fieldApi.form.getFieldValue("password")
									? "Passwords don't match"
									: undefined,
						}}
					>
						{(field) => (
							<field.PasswordField
								label="Repeat password"
								autoComplete="new-password"
							/>
						)}
					</form.AppField>
					<form.AppForm>
						<form.SubmitButton label="Create login" loading={isSaving} />
					</form.AppForm>
					<Link
						to="/welcome"
						className="block text-xs text-muted-foreground hover:text-foreground"
					>
						← Back
					</Link>
				</AppCard>
			</form>
		</div>
	);
}
