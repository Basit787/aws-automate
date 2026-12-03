import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

import { FieldShell } from "./field-shell";
import { useFieldContext } from "./form-context";

type SelectFieldProps = { label: string; hint?: string; options: string[] };

export const SelectField = ({ label, hint, options }: SelectFieldProps) => {
	const field = useFieldContext<string>();

	return (
		<FieldShell
			name={field.name}
			label={label}
			hint={hint}
			errors={field.state.meta.errors}
		>
			<Select
				value={field.state.value}
				onValueChange={(v) => field.handleChange(v)}
			>
				<SelectTrigger id={field.name} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map((o) => (
						<SelectItem key={o} value={o}>
							{o}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</FieldShell>
	);
};
