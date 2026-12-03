import { Input } from "@/components/ui/input";

import { FieldShell } from "./field-shell";
import { useFieldContext } from "./form-context";

type PasswordFieldProps = {
	label: string;
	hint?: string;
	autoComplete?: string;
	autoFocus?: boolean;
};

export const PasswordField = ({
	label,
	hint,
	autoComplete = "off",
	autoFocus,
}: PasswordFieldProps) => {
	const field = useFieldContext<string>();

	return (
		<FieldShell
			name={field.name}
			label={label}
			hint={hint}
			errors={field.state.meta.isTouched ? field.state.meta.errors : []}
		>
			<Input
				id={field.name}
				type="password"
				value={field.state.value ?? ""}
				autoComplete={autoComplete}
				autoFocus={autoFocus}
				onBlur={field.handleBlur}
				onChange={(e) => field.handleChange(e.target.value)}
			/>
		</FieldShell>
	);
};
