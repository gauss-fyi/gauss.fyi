import { createContext, useContext, type ReactNode } from 'react';
import type { ResolvedPage } from '@/types/concept';

export interface TextEdit {
    blockKey: string;
    field: 'title' | 'body' | 'label' | 'page_title';
    text: string;
    // null means the wording still comes from the lesson source.
    previous?: string | null;
    // Offset of this paragraph or list item within the CMS block.
    start?: number;
    slots?: Record<string, ReactNode>;
}

export const Editing = createContext<{ page?: ResolvedPage; open?: (edit: TextEdit) => void }>({});

export function EditText(edit: TextEdit) {
    const { open } = useContext(Editing);
    if (!open) return null;
    const label =
        edit.field === 'label' || edit.blockKey.startsWith('inline-label-')
            ? 'step label'
            : edit.field === 'body'
              ? 'text'
              : 'heading';
    return (
        <button
            type="button"
            className="ml-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full align-middle text-ink-3 hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
            aria-label={`Edit ${label} — ${edit.text.slice(0, 48)}`}
            title="Edit text"
            onClick={() => open(edit)}
        >
            <svg
                aria-hidden="true"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="m15 5 4 4M4 20l4.5-1L21 6.5a2.83 2.83 0 0 0-4-4L4.5 15Z" />
            </svg>
        </button>
    );
}
