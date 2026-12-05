import {
  ArrowLeftIcon,
  DownloadIcon,
  EyeIcon,
  FilePlusIcon,
  FolderIcon,
  FolderPlusIcon,
  UploadIcon,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import type { ActionButtonConfig } from '@/components/common/action-button';
import { AppAlert } from '@/components/common/app-alert';
import { AppDialog } from '@/components/common/app-dialog';
import {
  AwsTable,
  type BulkAction,
  type RowAction,
  type TableColumn,
} from '@/components/table';
import { Button } from '@/components/ui/button';
import { useS3Objects, useStageUpload } from '../api/hook';
import type { FormSpec } from '../specs';
import { ActionDialog } from './action-dialog';

type S3BrowserDialogProps = {
  bucket: string;
  createState: 'show' | 'warn' | 'hide';
  autoApprove: boolean;
  onClose: () => void;
};

type Entry = {
  key: string;
  name: string;
  folder: boolean;
  size: string;
  modified: string;
};

const objectUrl = (bucket: string, key: string, inline: boolean) => {
  const params = new URLSearchParams({ bucket, key });
  if (inline) {
    params.set('inline', '1');
  }
  return `/api/files/s3/object?${params.toString()}`;
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export const S3BrowserDialog = ({
  bucket,
  createState,
  autoApprove,
  onClose,
}: S3BrowserDialogProps) => {
  const [prefix, setPrefix] = useState('');
  const [spec, setSpec] = useState<FormSpec | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, error, refetch } = useS3Objects(bucket, prefix);
  const { mutate: stage, isPending: isStaging } = useStageUpload();

  const entries: Entry[] = [
    ...(data?.prefixes ?? []).map((p) => ({
      key: p,
      name: p.slice(prefix.length),
      folder: true,
      size: '',
      modified: '',
    })),
    ...(data?.objects ?? []).map((o) => ({
      key: o.key,
      name: o.key.slice(prefix.length),
      folder: false,
      size: formatSize(o.size),
      modified: o.modified,
    })),
  ];
  const parent = prefix.split('/').slice(0, -2).join('/');
  const trimSlashes = (value: unknown) => {
    return String(value ?? '').replace(/^\/+|\/+$/g, '');
  };
  const newFolder: FormSpec = {
    actionId: 's3_upload_object',
    label: 'New folder',
    level: 'create',
    fields: [{ name: 'name', label: 'Folder name', type: 'text' }],
    build: (v) => ({ bucket, key: `${prefix}${trimSlashes(v.name)}/` }),
  };
  const newFile: FormSpec = {
    actionId: 's3_upload_object',
    label: 'New file',
    level: 'create',
    fields: [
      {
        name: 'name',
        label: 'File name',
        type: 'text',
        placeholder: 'notes.txt',
      },
      { name: 'content', label: 'Content', type: 'textarea', optional: true },
    ],
    build: (v) => ({
      bucket,
      key: `${prefix}${trimSlashes(v.name)}`,
      content: String(v.content ?? ''),
    }),
  };
  const warnMark = createState === 'warn' ? '⚠ ' : '';
  const permissionTip =
    createState === 'warn'
      ? "The app couldn't confirm you may write to this bucket"
      : undefined;
  const actions: ActionButtonConfig[] = [
    {
      label: `${warnMark}New folder`,
      icon: FolderPlusIcon,
      size: 'sm',
      tooltip: permissionTip,
      hidden: createState === 'hide',
      onClick: () => setSpec(newFolder),
    },
    {
      label: `${warnMark}New file`,
      icon: FilePlusIcon,
      size: 'sm',
      tooltip: permissionTip,
      hidden: createState === 'hide',
      onClick: () => setSpec(newFile),
    },
    {
      label: `${warnMark}Upload`,
      icon: UploadIcon,
      size: 'sm',
      tooltip: permissionTip ?? 'Upload one file into this folder',
      hidden: createState === 'hide',
      disabled: isStaging,
      onClick: () => fileRef.current?.click(),
    },
  ];
  const rowActions: RowAction<Entry>[] = [
    {
      label: 'View',
      icon: EyeIcon,
      href: (e) => objectUrl(bucket, e.key, true),
      target: '_blank',
      hidden: (e) => e.folder,
      tooltip: 'Open in a new tab',
    },
    {
      label: 'Download',
      icon: DownloadIcon,
      href: (e) => objectUrl(bucket, e.key, false),
      hidden: (e) => e.folder,
    },
  ];
  const bulkActions: BulkAction<Entry>[] = [
    {
      label: 'Download',
      icon: DownloadIcon,
      tooltip: 'Download every selected file (folders are skipped)',
      disabled: (rows) => rows.every((e) => e.folder),
      onClick: (rows) => {
        for (const e of rows.filter((r) => !r.folder)) {
          window.open(objectUrl(bucket, e.key, false), '_blank');
        }
      },
    },
  ];

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    stage(file, {
      onSuccess: ({ uploadId }) => {
        setSpec({
          actionId: 's3_upload_object',
          label: `Upload ${file.name}`,
          level: 'create',
          fields: [],
          build: () => ({ bucket, key: `${prefix}${file.name}`, uploadId }),
        });
      },
    });
  };

  const closeAction = () => {
    setSpec(null);
    refetch();
  };
  const columns: TableColumn<Entry>[] = [
    {
      key: 'name',
      header: 'name',
      sortable: true,
      cell: (e) =>
        e.folder ? (
          <Button variant="link" size="sm" onClick={() => setPrefix(e.key)}>
            <FolderIcon />
            {e.name}
          </Button>
        ) : (
          e.name
        ),
    },
    { key: 'size', header: 'size' },
    { key: 'modified', header: 'modified', sortable: true },
  ];

  return (
    <>
      <AppDialog
        title={bucket}
        description={`/${prefix}`}
        onClose={onClose}
        className="sm:max-w-3xl"
      >
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={pickFile}
        />
        {error && <AppAlert tone="destructive">{error.message}</AppAlert>}
        <AwsTable
          tableConfig={{
            columns,
            rows: entries,
            isLoading,
            emptyText: 'No files here.',
            getRowId: (e) => e.key,
            actions,
            rowActions,
            bulkActions,
          }}
          filterConfig={{ search: { placeholder: 'Filter this folder' } }}
        />
        {prefix && (
          <div className="flex">
            <Button
              variant="outline"
              onClick={() => setPrefix(parent ? `${parent}/` : '')}
            >
              <ArrowLeftIcon />
              Back
            </Button>
          </div>
        )}
      </AppDialog>
      {spec && (
        <ActionDialog
          service="s3"
          spec={spec}
          warn={createState === 'warn'}
          autoApprove={autoApprove}
          onClose={closeAction}
        />
      )}
    </>
  );
};
