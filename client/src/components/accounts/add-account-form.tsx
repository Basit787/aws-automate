import { AppCard } from "@/components/common/app-card";
import { useAppForm } from "@/components/form/app-form";
import { REGIONS } from "@/lib/regions";
import { useAddAccount } from "@/routes/_lib/api/accounts/hook";

type AddAccountFormProps = { title?: string; description?: string };

export const AddAccountForm = ({
	title = "Add an AWS account",
	description = "Keys are checked with AWS, then encrypted with your password.",
}: AddAccountFormProps) => {
	const { mutate: addAccount, isPending: isAdding } = useAddAccount();

	const form = useAppForm({
		defaultValues: {
			name: "",
			accessKeyId: "",
			secretAccessKey: "",
			region: "ap-south-1",
			endpointUrl: "",
		},
		onSubmit: ({ value, formApi }) => {
			addAccount(
				{
					name: value.name.trim(),
					accessKeyId: value.accessKeyId.trim(),
					secretAccessKey: value.secretAccessKey.trim(),
					region: value.region,
					endpointUrl: value.endpointUrl.trim() || undefined,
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
		<AppCard title={title} description={description}>
			<form
				className="grid gap-3 sm:grid-cols-2"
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
					{(field) => (
						<field.TextField label="Account name" placeholder="staging" />
					)}
				</form.AppField>
				<form.AppField name="region">
					{(field) => (
						<field.SelectField label="Default region" options={REGIONS} />
					)}
				</form.AppField>
				<form.AppField
					name="accessKeyId"
					validators={{
						onChange: ({ value }) => (value.trim() ? undefined : "Required"),
					}}
				>
					{(field) => (
						<field.TextField label="Access key ID" placeholder="AKIA…" />
					)}
				</form.AppField>
				<form.AppField
					name="secretAccessKey"
					validators={{
						onChange: ({ value }) => (value.trim() ? undefined : "Required"),
					}}
				>
					{(field) => <field.PasswordField label="Secret access key" />}
				</form.AppField>
				<div className="sm:col-span-2">
					<form.AppField
						name="endpointUrl"
						validators={{
							onChange: ({ value }) =>
								!value || /^https?:\/\//.test(value)
									? undefined
									: "Must start with http:// or https://",
						}}
					>
						{(field) => (
							<field.TextField
								label="Endpoint URL"
								hint="optional, for a local emulator like Floci or LocalStack"
								placeholder="http://host.docker.internal:4566"
							/>
						)}
					</form.AppField>
				</div>
				<div className="sm:col-span-2">
					<form.AppForm>
						<form.SubmitButton label="Add account" loading={isAdding} />
					</form.AppForm>
				</div>
			</form>
		</AppCard>
	);
};
