import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { useSaveShortcut } from '@/hooks/useSaveShortcut';

import type { TextEdit } from './EditText';
import { InlineProse, Prose } from './Prose';

const tokens = (text: string) =>
    Array.from(text.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g), (match) => match[1])
        .sort()
        .join(',');

export default function EditDialog({ edit, url, close }: { edit: TextEdit; url: string; close: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const saveButton = useRef<HTMLButtonElement>(null);
    useSaveShortcut(() => saveButton.current?.click());
    const [text, setText] = useState(edit.text);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const valid = tokens(text) === tokens(edit.text);
    const plain =
        edit.field === 'page_title' ||
        edit.field === 'label' ||
        edit.blockKey.startsWith('inline-label-') ||
        (url.includes('/site/about/') && edit.field === 'title');
    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);

    async function publish() {
        const previous = edit.previous === undefined ? edit.text : edit.previous;
        let replacement = text.trim();
        if (edit.start !== undefined && previous) {
            replacement = previous.slice(0, edit.start) + replacement + previous.slice(edit.start + edit.text.length);
        }
        setSaving(true);
        setError('');
        try {
            const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];
            const response = await fetch(url, {
                method: 'PUT',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
                },
                body: JSON.stringify({
                    key: edit.blockKey,
                    field: edit.field,
                    previous,
                    text: replacement,
                    original: previous === null ? edit.text : undefined,
                }),
            });
            if (response.redirected || response.status === 419 || response.status === 401)
                throw new Error('Sign in again in another tab, then retry.');
            if (response.status === 409)
                throw new Error(
                    'This text has changed or has a pending draft. Check the page editor before publishing.',
                );
            if (response.status === 422)
                throw new Error('Check the length of the text and keep all live values in place.');
            if (!response.ok || !(await response.json()).published)
                throw new Error('Could not publish. Please try again.');
            router.reload({ only: ['content', 'page'], onFinish: close });
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not publish. Please try again.');
            setSaving(false);
        }
    }
    return (
        <dialog
            ref={dialog}
            aria-labelledby="edit-heading"
            onCancel={(event) => {
                event.preventDefault();
                if (!saving) close();
            }}
            className="m-auto max-h-[90dvh] w-[min(38rem,94vw)] overflow-y-auto rounded-2xl border border-rule bg-card p-5 text-ink shadow-xl backdrop:bg-black/40 sm:p-6"
        >
            <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    void publish();
                }}
            >
                <div className="flex items-center justify-between">
                    <h2 id="edit-heading" className="text-xl font-bold">
                        Edit text
                    </h2>
                    <button
                        type="button"
                        aria-label="Close"
                        className="size-9 cursor-pointer rounded-full text-2xl hover:bg-paper-2"
                        disabled={saving}
                        onClick={close}
                    >
                        ×
                    </button>
                </div>
                <textarea
                    aria-label="Text"
                    autoFocus
                    rows={Math.min(12, Math.max(3, Math.ceil(edit.text.length / 50) + 1))}
                    value={text}
                    className="w-full resize-y rounded-xl border border-rule bg-paper px-3 py-2 text-base leading-relaxed focus:outline-2 focus:outline-focus"
                    onChange={(event) => setText(event.target.value)}
                    readOnly={saving}
                />
                {tokens(edit.text) && (
                    <p className={valid ? 'text-sm text-ink-2' : 'text-sm text-red'}>
                        Keep each value in double braces so it updates with the simulation.
                    </p>
                )}
                <div className="flex flex-col gap-2 rounded-xl bg-paper-2 p-3 leading-relaxed text-ink-2">
                    <span className="text-xs font-semibold text-ink-3">Preview</span>
                    {plain ? (
                        text
                    ) : edit.start === undefined ? (
                        <InlineProse text={text} slots={edit.slots} previewSlots />
                    ) : (
                        <Prose text={text} slots={edit.slots} previewSlots />
                    )}
                </div>
                {error && (
                    <p role="alert" className="text-sm text-red">
                        {error}
                    </p>
                )}
                <div className="flex justify-end gap-3">
                    <button type="button" className="btn" disabled={saving} onClick={close}>
                        Cancel
                    </button>
                    <button
                        ref={saveButton}
                        type="submit"
                        aria-keyshortcuts="Meta+S Control+S"
                        className="btn btn-primary"
                        disabled={saving || !valid || !text.trim() || text.trim() === edit.text}
                    >
                        {saving ? 'Publishing…' : 'Save and publish'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
