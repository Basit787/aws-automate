import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type KeyValueEditorProps = {
  label: string;
  onChange: (value: Record<string, string>) => void;
};

type Pair = { id: number; key: string; value: string };

let nextPairId = 1;

export const KeyValueEditor = ({ label, onChange }: KeyValueEditorProps) => {
  const [pairs, setPairs] = useState<Pair[]>([
    { id: nextPairId++, key: '', value: '' },
  ]);

  const update = (next: Pair[]) => {
    setPairs(next);
    onChange(
      Object.fromEntries(
        next.filter((p) => p.key.trim()).map((p) => [p.key.trim(), p.value]),
      ),
    );
  };

  const change = (id: number, patch: Partial<Pair>) => {
    update(pairs.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  return (
    <div className="grid gap-1.5">
      <Label>
        {label}
        <span className="font-normal text-muted-foreground">
          each key becomes an env var
        </span>
      </Label>
      {pairs.map((p) => (
        <div key={p.id} className="flex gap-2">
          <Input
            value={p.key}
            placeholder="KEY"
            className="font-mono"
            onChange={(e) => change(p.id, { key: e.target.value })}
          />
          <Input
            type="password"
            value={p.value}
            placeholder="value"
            autoComplete="off"
            onChange={(e) => change(p.id, { value: e.target.value })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remove pair"
            disabled={pairs.length === 1}
            onClick={() => update(pairs.filter((x) => x.id !== p.id))}
          >
            <Trash2Icon />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() =>
          update([...pairs, { id: nextPairId++, key: '', value: '' }])
        }
      >
        <PlusIcon />
        Add pair
      </Button>
    </div>
  );
};
