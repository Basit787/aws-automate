import { createFileRoute, Link } from '@tanstack/react-router';
import {
  CopyIcon,
  EyeIcon,
  FolderOpenIcon,
  RefreshCwIcon,
  SquareTerminalIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { ActionButtonConfig } from '@/components/common/action-button';
import { AppAlert } from '@/components/common/app-alert';
import { PageHeader } from '@/components/common/page-header';
import {
  AwsTable,
  type BulkAction,
  type FilterConfig,
  type RowAction,
  type TableColumn,
} from '@/components/table';
import { buttonState } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { useStatusStore } from '@/routes/_lib/stores/status-store';
import { useResources } from './_lib/api/hook';
import { ActionDialog } from './_lib/components/action-dialog';
import { ResourceViewDialog } from './_lib/components/resource-view-dialog';
import { S3BrowserDialog } from './_lib/components/s3-browser-dialog';
import { type FormSpec, type Row, SERVICE_SPECS } from './_lib/specs';
import {
  type CommandContext,
  resourceCommands,
  serviceCommands,
} from './_lib/terminal/terminal-commands';
import { TerminalDialog } from './_lib/terminal/terminal-dialog';

export const Route = createFileRoute('/services/$service/')({
  component: ServicePage,
});

type OpenDialog =
  | { kind: 'action'; spec: FormSpec; row?: Row }
  | { kind: 'view'; row: Row }
  | { kind: 'terminal'; row?: Row }
  | { kind: 'files'; bucket: string }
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
    status?.state === 'unlocked'
      ? status.accounts.find((a) => a.active)
      : undefined;
  const context: CommandContext = {
    provider: activeAccount?.provider ?? 'aws',
    region: activeAccount?.region ?? 'us-east-1',
    endpointUrl: activeAccount?.endpointUrl ?? null,
    subscriptionId: activeAccount?.subscriptionId ?? null,
  };

  const stateOf = (s: FormSpec) => {
    return map ? buttonState(map, service, s.level) : 'hide';
  };
  const closeDialog = () => {
    setDialog(null);
  };

  if (!spec) {
    return (
      <p className="text-sm text-muted-foreground">
        Unknown service.{' '}
        <Link to="/" className="text-primary">
          Back
        </Link>
      </p>
    );
  }

  const rowLabel = (row: Row) => String(row[spec.columns[0]] ?? '');
  const columns: TableColumn<Row>[] = spec.columns.map((c) => ({
    key: c,
    header: c,
    sortable: true,
  }));
  const warnTip = "The app couldn't confirm you have this permission";
  const actions: ActionButtonConfig[] = [
    {
      label: 'Reload',
      icon: RefreshCwIcon,
      spinning: isFetching,
      disabled: isFetching,
      onClick: () => refetch(),
    },
    {
      label: 'Terminal',
      icon: SquareTerminalIcon,
      tooltip: `Run ${context.provider === 'azure' ? 'Azure' : 'AWS'} CLI commands in this account`,
      onClick: () => setDialog({ kind: 'terminal' }),
    },
    ...spec.create.map(
      (c): ActionButtonConfig => ({
        id: c.actionId,
        label: `${stateOf(c) === 'warn' ? '⚠ ' : ''}${c.label}`,
        variant: 'default',
        hidden: stateOf(c) === 'hide',
        tooltip: stateOf(c) === 'warn' ? warnTip : undefined,
        onClick: () => setDialog({ kind: 'action', spec: c }),
      }),
    ),
  ];
  const rowActions: RowAction<Row>[] = [
    {
      label: 'Browse',
      icon: FolderOpenIcon,
      hidden: () => service !== 's3',
      tooltip: 'Browse, view, download and upload files',
      onClick: (row) => setDialog({ kind: 'files', bucket: String(row.name) }),
    },
    {
      label: 'View',
      icon: EyeIcon,
      onClick: (row) => setDialog({ kind: 'view', row }),
    },
    {
      label: 'Terminal',
      icon: SquareTerminalIcon,
      onClick: (row) => setDialog({ kind: 'terminal', row }),
    },
    ...spec.row.map(
      (r): RowAction<Row> => ({
        id: r.actionId,
        label: `${stateOf(r) === 'warn' ? '⚠ ' : ''}${r.label}`,
        className: r.level === 'delete' ? 'text-destructive' : undefined,
        tooltip: stateOf(r) === 'warn' ? warnTip : undefined,
        hidden: (row) => stateOf(r) === 'hide' || (!!r.when && !r.when(row)),
        onClick: (row) => setDialog({ kind: 'action', spec: r, row }),
      }),
    ),
  ];
  const bulkActions: BulkAction<Row>[] = [
    {
      label: 'Copy names',
      icon: CopyIcon,
      tooltip: `Copy the ${spec.columns[0]} of every selected row`,
      onClick: (selected) =>
        navigator.clipboard.writeText(selected.map(rowLabel).join('\n')),
    },
  ];
  const filterConfig: FilterConfig = {
    search: { placeholder: `Search ${spec.title.toLowerCase()}` },
    selects: ['kind', 'state', 'status', 'type', 'runtime', 'engine']
      .filter((c) => spec.columns.includes(c))
      .map((c) => ({ key: c, label: c })),
  };
  const terminalRow = dialog?.kind === 'terminal' ? dialog.row : undefined;
  const terminalCommands = terminalRow
    ? resourceCommands(service, terminalRow)
    : null;

  return (
    <div className="space-y-4">
      <PageHeader title={spec.title} showBack />
      {error && <AppAlert tone="destructive">{error.message}</AppAlert>}
      <AwsTable
        key={service}
        tableConfig={{
          columns,
          rows,
          isLoading,
          emptyText:
            context.provider === 'azure'
              ? 'Nothing here yet in this subscription.'
              : 'Nothing here yet in this region.',
          getRowId: (row) =>
            spec.columns.map((c) => String(row[c] ?? '')).join('|'),
          actions,
          rowActions,
          bulkActions,
        }}
        filterConfig={filterConfig}
      />
      {dialog?.kind === 'action' && (
        <ActionDialog
          service={service}
          spec={dialog.spec}
          row={dialog.row}
          warn={stateOf(dialog.spec) === 'warn'}
          autoApprove={!!activeAccount?.endpointUrl}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'files' && (
        <S3BrowserDialog
          bucket={dialog.bucket}
          createState={map ? buttonState(map, 's3', 'create') : 'hide'}
          autoApprove={!!activeAccount?.endpointUrl}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'view' && (
        <ResourceViewDialog
          service={service}
          title={rowLabel(dialog.row)}
          row={dialog.row}
          viewCommand={resourceCommands(service, dialog.row).view}
          context={context}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'terminal' && (
        <TerminalDialog
          service={service}
          title={terminalRow ? rowLabel(terminalRow) : spec.title}
          context={context}
          suggestions={
            terminalCommands?.suggestions ?? serviceCommands[service] ?? []
          }
          localExtras={terminalCommands?.localExtras ?? []}
          instanceId={
            service === 'ec2' && terminalRow
              ? String(terminalRow.id)
              : undefined
          }
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
