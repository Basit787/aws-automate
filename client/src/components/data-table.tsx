import type { ReactNode } from "react";

import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

export type Column<T> = {
	key: string;
	header: string;
	render?: (row: T) => ReactNode;
};

type DataTableProps<T> = {
	columns: Column<T>[];
	rows: T[] | undefined;
	getRowId: (row: T) => string;
	isLoading?: boolean;
	emptyText: string;
	rowActions?: (row: T) => ReactNode;
};

export const DataTable = <T,>({
	columns,
	rows,
	getRowId,
	isLoading,
	emptyText,
	rowActions,
}: DataTableProps<T>) => {
	const colSpan = columns.length + (rowActions ? 1 : 0);

	return (
		<div className="rounded-lg border bg-card">
			<Table>
				<TableHeader>
					<TableRow>
						{columns.map((c) => (
							<TableHead key={c.key}>{c.header}</TableHead>
						))}
						{rowActions && <TableHead />}
					</TableRow>
				</TableHeader>
				<TableBody>
					{isLoading && (
						<TableRow>
							<TableCell colSpan={colSpan} className="text-muted-foreground">
								Loading…
							</TableCell>
						</TableRow>
					)}
					{!isLoading && rows?.length === 0 && (
						<TableRow>
							<TableCell colSpan={colSpan} className="text-muted-foreground">
								{emptyText}
							</TableCell>
						</TableRow>
					)}
					{rows?.map((row) => (
						<TableRow key={getRowId(row)}>
							{columns.map((c) => (
								<TableCell key={c.key} className="font-mono text-xs">
									{c.render
										? c.render(row)
										: String((row as Record<string, unknown>)[c.key] ?? "")}
								</TableCell>
							))}
							{rowActions && (
								<TableCell className="text-right">{rowActions(row)}</TableCell>
							)}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
};
