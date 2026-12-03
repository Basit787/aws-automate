import { useAppForm } from "@/components/form/app-form";
import type { FormSpec } from "@/lib/forms";

type ActionFormProps = {
	spec: FormSpec;
	isPreparing: boolean;
	onSubmit: (values: Record<string, unknown>) => void;
};

export const ActionForm = ({
	spec,
	isPreparing,
	onSubmit,
}: ActionFormProps) => {
	const form = useAppForm({
		defaultValues: Object.fromEntries(
			spec.fields.map((f) => [
				f.name,
				f.default ??
					(f.type === "checkbox"
						? false
						: f.type === "number"
							? Number.NaN
							: ""),
			]),
		) as Record<string, unknown>,
		onSubmit: ({ value }) => {
			onSubmit(value);
		},
	});

	return (
		<form
			className="space-y-3"
			onSubmit={(e) => {
				e.preventDefault();
				form.handleSubmit();
			}}
		>
			{spec.fields.map((f) => (
				<form.AppField
					key={f.name}
					name={f.name}
					validators={{
						onChange: ({ value }) =>
							!f.optional && (value === "" || Number.isNaN(value))
								? "Required"
								: undefined,
					}}
				>
					{(field) => {
						const hint = f.hint ?? (f.optional ? "optional" : undefined);
						if (f.type === "checkbox") {
							return <field.CheckboxField label={f.label} />;
						}
						if (f.type === "select") {
							return (
								<field.SelectField
									label={f.label}
									hint={hint}
									options={f.options ?? []}
								/>
							);
						}
						if (f.type === "textarea") {
							return (
								<field.TextareaField label={f.label} hint={hint} rows={8} />
							);
						}
						if (f.type === "number") {
							return <field.NumberField label={f.label} hint={hint} />;
						}
						return (
							<field.TextField
								label={f.label}
								hint={hint}
								placeholder={f.placeholder}
							/>
						);
					}}
				</form.AppField>
			))}
			<form.AppForm>
				<form.SubmitButton label="Review plan" loading={isPreparing} />
			</form.AppForm>
		</form>
	);
};
