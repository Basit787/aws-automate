import { SquareTerminalIcon } from "lucide-react";

import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@/components/ui/trace";

import type { TerminalResult } from "../api/api";

export type TerminalLine = {
	id: number;
	command: string;
	result?: TerminalResult;
	error?: string;
	pending?: boolean;
};

type TerminalEntryProps = { line: TerminalLine };

const titleOf = (line: TerminalLine, command: string): string => {
	if (line.pending) {
		return `Running ${command}`;
	}
	if (line.error) {
		return `${command} was not run`;
	}
	if (line.result?.status === "needs_confirmation") {
		return `${command} needs confirmation`;
	}
	if (line.result?.status === "error") {
		return `${command} exited with code ${line.result.exitCode}`;
	}
	return `Ran ${command}`;
};

export const TerminalEntry = ({ line }: TerminalEntryProps) => {
	const command = line.command.startsWith("aws ")
		? line.command
		: `aws ${line.command}`;
	const isError = !!line.error || line.result?.status === "error";
	const status = line.pending
		? "running"
		: isError
			? "error"
			: line.result?.status === "needs_confirmation"
				? "pending"
				: undefined;
	const output =
		line.error ??
		(line.result?.status === "needs_confirmation"
			? `This changes AWS in ${line.result.accountName}. Type yes and press Enter to run it.`
			: line.result?.output ||
				(line.result?.status === "ok" ? "(no output)" : ""));

	return (
		<TraceCollapsible defaultOpen>
			<TraceCollapsibleTrigger>
				<TraceLine status={status}>
					<TraceIcon>
						<SquareTerminalIcon />
					</TraceIcon>
					<TraceTitle className="font-mono text-xs">
						{titleOf(line, command)}
					</TraceTitle>
				</TraceLine>
			</TraceCollapsibleTrigger>
			{output && (
				<TraceCollapsibleContent>
					<CodeBlock size="sm">
						<CodeBlockContent
							wrap
							className={`max-h-64 ${isError ? "text-destructive" : ""}`}
						>
							{output}
						</CodeBlockContent>
					</CodeBlock>
				</TraceCollapsibleContent>
			)}
		</TraceCollapsible>
	);
};
