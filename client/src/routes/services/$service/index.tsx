import { createFileRoute, Link } from "@tanstack/react-router";
import { EyeIcon, RefreshCwIcon, SquareTerminalIcon } from "lucide-react";
import { useState } from "react";

import { AppAlert } from "@/components/common/app-alert";
import { PageHeader } from "@/components/common/page-header";
import { type Column, DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { type FormSpec, type Row, SERVICE_SPECS } from "@/lib/forms";
import { buttonState } from "@/lib/perm";
import {
	type CommandContext,
	resourceCommands,
	serviceCommands,
} from "@/lib/terminal-commands";
import { usePermissions } from "@/routes/_lib/api/permissions/hook";
import { useStatusStore } from "@/routes/_lib/stores/status-store";

import { useResources } from "./_lib/api/hook";
import { ActionDialog } from "./_lib/components/action-dialog";
import { ResourceViewDialog } from "./_lib/components/resource-view-dialog";
import { TerminalDialog } from "./_lib/components/terminal-dialog";

export const Route = createFileRoute("/services/$service/")({
	component: ServicePage,
});

type OpenDialog =
	| { kind: "action"; spec: FormSpec; row?: Row }
	| { kind: "view"; row: Row }
	| { kind: "terminal"; row?: Row }
	| null;

function ServicePage() {
	const { service } = Route.useParams();
	const status = useStatusStore((s) => s.status);
	const { data: permissions } = usePermissions();
	const {
		data: rows,
		isLoading,
		error,
		refetch,
		isFetching,
	} = useResources(service);
	const [dialog, setDialog] = useState<OpenDialog>(null);

	const spec = SERVICE_SPECS[service];
	const map = permissions?.map;
	const activeAccount =
		status?.state === "unlocked"
			? status.accounts.find((a) => a.active)
			: undefined;
	const context: CommandContext = {
		region: activeAccount?.region ?? "us-east-1",
		endpointUrl: activeAccount?.endpointUrl ?? null,
	};

	const stateOf = (s: FormSpec) => {
		return map ? buttonState(map, service, s.level) : "hide";
	};
	const createActions = spec
		? spec.create.filter((c) => stateOf(c) !== "hide")
		: [];
	const rowActionsFor = (row: Row) => {
		return spec.row.filter(
			(r) => stateOf(r) !== "hide" && (!r.when || r.when(row)),
		);
	};
	const closeDialog = () => {
		setDialog(null);
	};

	if (!spec) {
		return (
			<p className="text-sm text-muted-foreground">
				Unknown service.{" "}
				<Link to="/" className="text-primary">
					Back
				</Link>
			</p>
		);
	}

	const columns: Column<Row>[] = spec.columns.map((c) => ({
		key: c,
		header: c,
	}));
	const rowLabel = (row: Row) => String(row[spec.columns[0]] ?? "");
	const terminalRow = dialog?.kind === "terminal" ? dialog.row : undefined;
	const terminalCommands = terminalRow
		? resourceCommands(service, terminalRow)
		: null;

	return (
		<div className="space-y-4">
			<PageHeader
				title={spec.title}
				showBack
				actions={
					<>
						<Button
							variant="outline"
							onClick={() => refetch()}
							disabled={isFetching}
						>
							<RefreshCwIcon className={isFetching ? "animate-spin" : ""} />
							Reload
						</Button>
						<Button
							variant="outline"
							onClick={() => setDialog({ kind: "terminal" })}
						>
							<SquareTerminalIcon />
							Terminal
						</Button>
						{createActions.map((c) => (
							<Button
								key={c.actionId}
								onClick={() => setDialog({ kind: "action", spec: c })}
							>
								{stateOf(c) === "warn" && "⚠ "}
								{c.label}
							</Button>
						))}
					</>
				}
			/>
			{error && <AppAlert tone="destructive">{error.message}</AppAlert>}
			<DataTable
				columns={columns}
				rows={rows}
				isLoading={isLoading}
				emptyText="Nothing here yet in this region."
				getRowId={(row) =>
					spec.columns.map((c) => String(row[c] ?? "")).join("|")
				}
				rowActions={(row) => (
					<>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setDialog({ kind: "view", row })}
						>
							<EyeIcon />
							View
						</Button>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setDialog({ kind: "terminal", row })}
						>
							<SquareTerminalIcon />
							Terminal
						</Button>
						{rowActionsFor(row).map((r) => (
							<Button
								key={r.actionId}
								variant="ghost"
								size="sm"
								className={r.level === "delete" ? "text-destructive" : ""}
								onClick={() => setDialog({ kind: "action", spec: r, row })}
							>
								{stateOf(r) === "warn" && "⚠ "}
								{r.label}
							</Button>
						))}
					</>
				)}
			/>
			{dialog?.kind === "action" && (
				<ActionDialog
					service={service}
					spec={dialog.spec}
					row={dialog.row}
					warn={stateOf(dialog.spec) === "warn"}
					onClose={closeDialog}
				/>
			)}
			{dialog?.kind === "view" && (
				<ResourceViewDialog
					service={service}
					title={rowLabel(dialog.row)}
					row={dialog.row}
					viewCommand={resourceCommands(service, dialog.row).view}
					context={context}
					onClose={closeDialog}
				/>
			)}
			{dialog?.kind === "terminal" && (
				<TerminalDialog
					service={service}
					title={terminalRow ? rowLabel(terminalRow) : spec.title}
					context={context}
					suggestions={
						terminalCommands?.suggestions ?? serviceCommands[service] ?? []
					}
					localExtras={terminalCommands?.localExtras ?? []}
					onClose={closeDialog}
				/>
			)}
		</div>
	);
}
