'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { fmtFileSize } from '@/lib/bytes';
import { createDocument, updateDocument } from './actions';

export type DocumentInitial = {
  id: string;
  title: string;
  description: string | null;
  kind: string;
  url: string | null;
  filename: string | null;
  stored: string | null;
  mime: string | null;
  size: number | null;
};

export function DocumentForm({ initial }: { initial?: DocumentInitial }) {
  const router = useRouter();
  const action = initial ? updateDocument.bind(null, initial.id) : createDocument;
  const [error, formAction, pending] = useActionState(action, null);
  const [kind, setKind] = useState(initial?.kind === 'link' ? 'link' : 'file');

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          defaultValue={initial?.title ?? ''}
          required
          maxLength={200}
          autoFocus={!initial}
          autoComplete="off"
        />
      </div>

      <div>
        <Label htmlFor="description">What it is</Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={initial?.description ?? ''}
          placeholder="Which language, which version, who it is for."
        />
      </div>

      <div>
        <Label htmlFor="kind">Kind</Label>
        <Select
          id="kind"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          aria-describedby="kind-help"
        >
          <option value="file">File</option>
          <option value="link">Link</option>
        </Select>
        <p id="kind-help" className="mt-1 text-xs text-neutral-500 max-w-prose">
          {kind === 'link'
            ? 'A link opens straight away.'
            : 'A file row points at a file in the server\u2019s upload directory. There is no upload box here yet \u2014 the file is put in that directory and named below.'}
        </p>
      </div>

      {kind === 'link' ? (
        <div>
          <Label htmlFor="url">Address</Label>
          <Input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={initial?.url ?? ''}
            placeholder="https://…"
          />
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-neutral-200 p-3 sm:p-4">
          <div>
            <Label htmlFor="filename">File name</Label>
            <Input
              id="filename"
              name="filename"
              defaultValue={initial?.filename ?? ''}
              autoComplete="off"
              spellCheck={false}
              placeholder="Microgreens & M60 (EN).pdf"
            />
          </div>
          <div>
            <Label htmlFor="stored">Stored as</Label>
            <Input
              id="stored"
              name="stored"
              defaultValue={initial?.stored ?? ''}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="stored-help"
              placeholder="doc_2cbb2bf4368bc2740512.pdf"
            />
            <p id="stored-help" className="mt-1 text-xs text-neutral-500 max-w-prose">
              The name on disk in the upload directory. This is the name the CRM opens when
              somebody taps Open, so it has to match the file exactly.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="mime">Type</Label>
              <Input
                id="mime"
                name="mime"
                defaultValue={initial?.mime ?? ''}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="application/pdf"
              />
            </div>
            <div>
              <Label htmlFor="size">Size in bytes</Label>
              <Input
                id="size"
                name="size"
                type="number"
                inputMode="numeric"
                step="1"
                min="0"
                defaultValue={initial?.size ?? ''}
                className="tabular-nums"
                aria-describedby={initial?.size ? 'size-help' : undefined}
              />
              {initial?.size != null && (
                <p id="size-help" className="mt-1 text-xs text-neutral-500 tabular-nums">
                  Currently {fmtFileSize(initial.size)}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div aria-live="assertive">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 max-w-prose"
          >
            {error}
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => router.push('/documents')}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Add document'}
        </Button>
      </div>
    </form>
  );
}
