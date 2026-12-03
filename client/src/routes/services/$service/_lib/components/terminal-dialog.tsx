import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { AppDialog } from "@/components/common/app-dialog";
import { Trace } from "@/components/ui/trace";
import type {
	CommandContext,
	CommandSuggestion,
} from "@/lib/terminal-commands";
import { toLocalCommand } from "@/lib/terminal-commands";

import { useRunTerminalCommand } from "../api/hook";
import { CommandChip } from "./command-chip";
import { TerminalEntry, type TerminalLine } from "./terminal-entry";

type TerminalDialogProps = {
	service: string;
	title: string;
	context: CommandContext;
	suggestions: CommandSuggestion[];
	localExtras: CommandSuggestion[];
	onClose: () => void;
};

let nextLineId = 1;

export const TerminalDialog = ({
	service,
	title,
	context,
	suggestions,
	localExtras,
	onClose,
}: TerminalDialogProps) => {
	const { mutate: run, isPending: isRunning } = useRunTerminalCommand(service);
	const [lines, setLines] = useState<TerminalLine[]>([]);
	const [input, setInput] = useState("");
	const [history, setHistory] = useState<string[]>([]);
	const [historyIndex, setHistoryIndex] = useState(-1);
	const [awaitingConfirm, setAwaitingConfirm] = useState<string | null>(null);
	const endRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	useEffect(() => {
		if (lines.length) {
			endRef.current?.scrollIntoView({ block: "end" });
		}
	}, [lines]);

	const updateLine = (id: number, patch: Partial<TerminalLine>) => {
		setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
	};

	const execute = (command: string, confirm = false) => {
		const id = nextLineId++;
		setLines((prev) => [...prev, { id, command, pending: true }]);
		run(
			{ command, confirm },
			{
				onSuccess: (result) => {
					updateLine(id, { pending: false, result });
					setAwaitingConfirm(
						result.status === "needs_confirmation" ? command : null,
					);
				},
				onError: (error) => {
					updateLine(id, { pending: false, error: error.message });
				},
			},
		);
	};

	const submit = () => {
		const value = input.trim();
		if (!value) {
			return;
		}
		setInput("");
		setHistoryIndex(-1);
		if (awaitingConfirm) {
			const confirmed = value.toLowerCase() === "yes";
			setLines((prev) => [
				...prev,
				{
					id: nextLineId++,
					command: value,
					error: confirmed ? undefined : "Cancelled.",
				},
			]);
			if (confirmed) {
				execute(awaitingConfirm, true);
			}
			setAwaitingConfirm(null);
			return;
		}
		if (value === "clear") {
			setLines([]);
			return;
		}
		setHistory((prev) => [value, ...prev].slice(0, 50));
		execute(value);
	};

	const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			e.preventDefault();
			submit();
		} else if (e.key === "ArrowUp" && history.length) {
			e.preventDefault();
			const next = Math.min(historyIndex + 1, history.length - 1);
			setHistoryIndex(next);
			setInput(history[next]);
		} else if (e.key === "ArrowDown" && historyIndex >= 0) {
			e.preventDefault();
			const next = historyIndex - 1;
			setHistoryIndex(next);
			setInput(next >= 0 ? history[next] : "");
		}
	};

	return (
		<AppDialog
			title={`Terminal · ${title}`}
			description="Runs aws commands in the active account. Reads run at once; changes ask for confirmation and are audited."
			onClose={onClose}
			className="sm:max-w-4xl"
		>
			<div className="flex flex-wrap gap-1.5">
				{suggestions.map((s) => (
					<CommandChip
						key={s.label}
						label={s.label}
						command={s.command}
						copyValue={toLocalCommand(s.command, context)}
						onRun={() => execute(s.command)}
					/>
				))}
			</div>
			<div className="overflow-hidden rounded-lg border bg-background">
				<div className="flex items-center gap-1.5 border-b px-3 py-2">
					<span className="size-2.5 rounded-full bg-red-500" />
					<span className="size-2.5 rounded-full bg-yellow-500" />
					<span className="size-2.5 rounded-full bg-green-500" />
					<span className="ml-2 font-mono text-xs text-muted-foreground">
						aws — {context.region}
					</span>
				</div>
				<Trace className="h-80 gap-3 overflow-y-auto p-3">
					{lines.length === 0 && (
						<div className="font-mono text-xs text-muted-foreground">
							Type an AWS CLI command, e.g. s3 ls or ec2 describe-instances. The
							leading "aws" is optional; "clear" empties the screen.
						</div>
					)}
					{lines.map((line) => (
						<TerminalEntry key={line.id} line={line} />
					))}
					<div ref={endRef} />
				</Trace>
				<div className="flex items-center gap-2 border-t px-3 py-2 font-mono text-sm">
					<span className="shrink-0 text-success">
						{awaitingConfirm ? "confirm?" : "$ aws"}
					</span>
					<input
						ref={inputRef}
						value={input}
						onChange={(e) => setInput(e.target.value)}
						onKeyDown={onKeyDown}
						disabled={isRunning}
						spellCheck={false}
						placeholder={
							awaitingConfirm ? "yes to run, anything else cancels" : "s3 ls"
						}
						className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/60"
					/>
				</div>
			</div>
			{localExtras.length > 0 && (
				<div className="space-y-1.5">
					<div className="text-xs text-muted-foreground">
						On your machine (uses your own AWS profile or key, never the app's)
					</div>
					<div className="flex flex-wrap gap-1.5">
						{localExtras.map((s) => (
							<CommandChip
								key={s.label}
								label={s.label}
								command={s.command}
								copyValue={s.command}
							/>
						))}
					</div>
				</div>
			)}
		</AppDialog>
	);
};
