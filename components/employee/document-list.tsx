'use client';

import { useState } from 'react';
import { RiFileTextLine } from '@remixicon/react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { Profile } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

/* Employee / Fiker Besufikad Documents / Contract Identification and
   Guarantor: 84px rows, title with a 16px file-type badge, upload line,
   Preview on the right, a divider under each. */
type Doc = Profile['documents'][number];

const FORMAT_TONE = { PDF: 'bg-[#E93544]', Docx: 'bg-[#6895FF]' } as const;

export function DocumentList({ documents }: { documents: Doc[] }) {
  const [preview, setPreview] = useState<Doc | null>(null);

  if (documents.length === 0) {
    return <p className="mt-8 text-paragraph-sm text-text-soft-400">No documents uploaded yet.</p>;
  }

  return (
    <>
      <ul className="mt-[22px]">
        {documents.map((doc) => (
          <li key={doc.title} className="flex items-center gap-4 border-b border-stroke-soft-200 pb-[22px] pt-0 [&+li]:pt-[18px]">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <span className="truncate text-label-sm text-text-strong-950">{doc.title}</span>
                <span className={cn('inline-flex h-4 shrink-0 items-center rounded-full px-2 text-subheading-2xs text-text-white-0', FORMAT_TONE[doc.format])}>
                  {doc.format}
                </span>
              </p>
              <p className="mt-1 text-paragraph-xs text-text-sub-600">
                {doc.kind} · Uploaded {doc.uploaded}
              </p>
            </div>
            <Button variant="neutral-stroke" onClick={() => setPreview(doc)}>
              <span className="px-1">Preview</span>
            </Button>
          </li>
        ))}
      </ul>

      <Dialog
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.title ?? ''}
        description={preview ? `${preview.kind} · ${preview.format} · Uploaded ${preview.uploaded}` : undefined}
        footer={
          <Button variant="neutral-stroke" onClick={() => setPreview(null)}>
            Close
          </Button>
        }
      >
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl bg-bg-weak-50 text-paragraph-sm text-text-sub-600">
          <RiFileTextLine aria-hidden className="size-8 text-text-soft-400" />
          The file opens here once documents come from your storage.
        </div>
      </Dialog>
    </>
  );
}
