import { Input } from "@/components/ui/input";

import { FieldShell } from "./field-shell";
import { useFieldContext } from "./form-context";

type TextFieldProps = {
	label: string;
	hint?: string;
	placeholder?: string;
	autoComplete?: string;
};

export const TextField = ({
	label,
	hint,
	placeholder,
	autoComplete = "off",
}: TextFieldProps) => {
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
				value={field.state.value ?? ""}
				placeholder={placeholder}
				autoComplete={autoComplete}
				spellCheck={false}
				onBlur={field.handleBlur}
				onChange={(e) => field.handleChange(e.target.value)}
			/>
		</FieldShell>
	);
};
