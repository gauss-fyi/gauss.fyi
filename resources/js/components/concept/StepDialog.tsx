import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { wordUndo } from '@/lib/wordUndo';
import { useSaveShortcut } from '@/hooks/useSaveShortcut';
import { StepFields } from '@/pages/Admin/StepFields';
import { type ContentBlockRecord, type EditableBlock, isUnsaved, toEditableBlocks } from '@/pages/Admin/editorSteps';
import { publishEdit } from './publishEdit';

interface Props {
    path: string;
    stepKey: string;
    close: () => void;
}

const fields = ({ block_key, label, title, body }: EditableBlock) => ({ block_key, label, title, body });

export default function StepDialog({ path, stepKey, close }: Props) {
    const pageUrl = '/admin/concepts/' + path;
    const url = pageUrl + '/steps/' + stepKey;
    const dialog = useRef<HTMLDialogElement>(null);
    const textarea = useRef<HTMLTextAreaElement>(null);
    const save = useRef<HTMLButtonElement>(null);
    const [original, setOriginal] = useState<EditableBlock>();
    const [step, setStep] = useState<EditableBlock>();
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    useSaveShortcut(() => save.current?.click());

    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        const controller = new AbortController();
        async function load() {
            const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
            if (response.redirected) throw Error('Sign in again in another tab, then retry.');
            if (!response.ok) throw Error('Could not load this step. Try the full page editor.');
            const data: ContentBlockRecord = await response.json();
            if (data.has_draft)
                throw Error('This step has an unpublished draft. Continue editing it in the full page editor.');
            if (controller.signal.aborted) return;
            const [document] = toEditableBlocks([data]);
            setOriginal(document);
            setStep(document);
        }
        void load().catch((reason) => {
            if (!controller.signal.aborted) setError(reason.message);
        });
        return () => {
            controller.abort();
            element.close();
        };
    }, [url]);

    const loaded = !!step;
    useEffect(() => {
        if (loaded) textarea.current?.focus({ preventScroll: true });
    }, [loaded]);

    async function publish() {
        if (!step || !original || saving) return;
        try {
            setError('');
            setSaving(true);
            await publishEdit(url, { previous: fields(original), step: fields(step) });
            router.reload({ only: ['content'], onFinish: close });
        } catch (reason) {
            setSaving(false);
            setError(reason instanceof Error ? reason.message : 'Could not publish. Please try again.');
        }
    }

    return (
        <dialog
            ref={dialog}
            aria-labelledby="step-editor-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!saving) close();
            }}
            className="m-auto w-[min(68rem,96vw)] max-w-none rounded-2xl border border-rule bg-card text-ink shadow-xl backdrop:bg-black/40"
        >
            <div className="flex max-h-[92dvh] flex-col">
                <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6">
                    <h2 id="step-editor-title" className="text-xl font-bold">
                        Edit step
                    </h2>
                    <a
                        className="ml-auto text-sm text-ink-2 underline underline-offset-4"
                        href={pageUrl + '#' + stepKey}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Full page editor
                    </a>
                    <button
                        type="button"
                        className="size-9 cursor-pointer rounded-full text-2xl hover:bg-paper-2"
                        aria-label="Close"
                        disabled={saving}
                        onClick={close}
                    >
                        ×
                    </button>
                </div>
                {step ? (
                    <fieldset
                        ref={wordUndo}
                        disabled={saving}
                        className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-4 [--editor-height:46dvh] sm:px-6"
                    >
                        <StepFields
                            path={path}
                            block={step}
                            viewMode="split"
                            compact
                            textareaRef={textarea}
                            onChange={(patch) => {
                                setError('');
                                setStep({ ...step, ...patch });
                            }}
                        />
                    </fieldset>
                ) : (
                    !error && (
                        <p role="status" className="p-6">
                            Loading step…
                        </p>
                    )
                )}
                {error && (
                    <p role="alert" className="px-6 py-3 text-sm text-red">
                        {error}
                    </p>
                )}
                <div className="flex justify-end gap-3 border-t border-rule px-4 py-3 sm:px-6">
                    <button type="button" className="btn" disabled={saving} onClick={close}>
                        Cancel
                    </button>
                    <button
                        ref={save}
                        type="button"
                        className="btn btn-primary"
                        disabled={saving || !step || !isUnsaved(step)}
                        onClick={() => void publish()}
                        aria-keyshortcuts="Meta+S Control+S"
                    >
                        {saving ? 'Publishing…' : 'Save and publish'}
                    </button>
                </div>
            </div>
        </dialog>
    );
}
