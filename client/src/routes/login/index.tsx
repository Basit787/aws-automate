import { createFileRoute, Link } from "@tanstack/react-router";

import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";
import { useSignIn } from "@/routes/_lib/api/auth/hook";

export const Route = createFileRoute("/login/")({ component: Login });

function Login() {
	const { mutate: signIn, isPending: isSigningIn } = useSignIn();

	const form = useAppForm({
		defaultValues: { email: "", password: "" },
		onSubmit: ({ value }) => {
			signIn({ email: value.email.trim(), password: value.password });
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
					title="Sign in"
					description="Your password also unlocks the AWS keys stored on this machine."
				>
					<form.AppField
						name="email"
						validators={{
							onChange: ({ value }) =>
								value.includes("@") ? undefined : "Enter your email",
						}}
					>
						{(field) => <field.TextField label="Email" autoComplete="email" />}
					</form.AppField>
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
							/>
						)}
					</form.AppField>
					<form.AppForm>
						<form.SubmitButton label="Sign in" loading={isSigningIn} />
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
