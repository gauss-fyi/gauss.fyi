import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { AnagramReview, type Review } from './AnagramReview';

type Lesson = { anagramInstalled: boolean } & (
    | { state: 'unchecked'; text: string; sha256: string }
    | { state: 'scored'; text: string; sha256: string; percent: number; passed: boolean; checkedAt: string }
);

const pill = 'rounded-full border border-rule px-3 py-1 font-mono text-xs text-ink-2';

export function PangramCheck({ editUrl, draft, unsaved }: { editUrl: string; draft: boolean; unsaved?: boolean }) {
    const { localEditor, content, page } = usePage().props;
    if (!localEditor) return null;
    if (unsaved) return <span className={pill}>Save edits to check with Pangram</span>;
    const url = editUrl + '/pangram' + (draft ? '?draft=1' : '');
    return <LocalCheck key={url} url={url} copy={content ?? page} />;
}

function LocalCheck({ url, copy }: { url: string; copy: unknown }) {
    const [lesson, setLesson] = useState<Lesson>();
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [open, setOpen] = useState<'pangram' | 'anagram' | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setOpen(null);
        setLesson(undefined);
        setFailed(false);
        async function load() {
            const response = await fetch(url, {
                signal: controller.signal,
                cache: 'no-store',
                headers: { Accept: 'application/json' },
            });
            if (!response.ok || response.redirected) throw new Error();
            const data: Lesson = await response.json();
            if (!controller.signal.aborted) setLesson(data);
        }
        void load().catch(() => {
            if (!controller.signal.aborted) setFailed(true);
        });
        return () => controller.abort();
    }, [url, copy, retry]);

    if (failed)
        return (
            <button type="button" className={pill} onClick={() => setRetry(retry + 1)}>
                Retry loading Pangram
            </button>
        );
    if (!lesson) return <span className={pill}>Loading saved score…</span>;
    const scored = lesson.state === 'scored';

    return (
        <>
            <button
                type="button"
                aria-haspopup="dialog"
                className={
                    scored
                        ? pill + ' cursor-pointer hover:border-ink'
                        : 'cursor-pointer rounded-full bg-ink px-3 py-1.5 font-mono text-xs font-semibold text-card hover:opacity-80'
                }
                onClick={() => setOpen('pangram')}
                title={scored ? 'View checked text and saved score' : 'Copy lesson text and enter your result'}
            >
                {scored
                    ? `Pangram · ${lesson.percent}% human · ${lesson.passed ? 'Pass' : 'Blocked'}`
                    : 'Check with Pangram'}
            </button>
            {lesson.anagramInstalled && (
                <button
                    type="button"
                    aria-haspopup="dialog"
                    className={pill + ' cursor-pointer hover:border-ink'}
                    onClick={() => setOpen('anagram')}
                >
                    Check with Anagram
                </button>
            )}
            {open && (
                <CheckDialog
                    standalone={open === 'anagram'}
                    url={url}
                    lesson={lesson}
                    close={() => setOpen(null)}
                    saved={(result) => {
                        setLesson(result);
                        setOpen(null);
                    }}
                />
            )}
        </>
    );
}

function CheckDialog({
    standalone,
    url,
    lesson,
    close,
    saved,
}: {
    standalone: boolean;
    url: string;
    lesson: Lesson;
    close: () => void;
    saved: (result: Lesson) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    const [message, setMessage] = useState('');
    const [score, setScore] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);

    const [review, setReview] = useState<Review>();
    const [highlight, setHighlight] = useState(false);
    const [running, setRunning] = useState(false);
    const [reviewError, setReviewError] = useState('');

    const started = useRef(false);
    const title = standalone ? 'Check with Anagram' : 'Check with Pangram';
    useEffect(() => {
        if (standalone && !started.current) {
            started.current = true;
            void firstPass();
        }
    }, [standalone]);

    async function firstPass() {
        if (review) {
            setHighlight(!highlight);
            return;
        }
        setRunning(true);
        setReviewError('');
        try {
            const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];
            const response = await fetch(url.replace('/pangram', '/anagram'), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-Pangram-Text': lesson.sha256,
                    'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
                },
            });
            if (response.status === 429) {
                setReviewError('Anagram is already checking another copy. Try again shortly.');
                return;
            }
            if (!response.ok || response.redirected) throw new Error();
            const result: Review | { state: 'changed' } = await response.json();
            if (result.state === 'changed') {
                setReviewError('The lesson changed. Refresh to review the latest text.');
                return;
            }
            setReview(result);
            setHighlight(true);
        } catch {
            setReviewError('Could not run Anagram locally. Check the installation on this Mac.');
        } finally {
            setRunning(false);
        }
    }

    async function copyText() {
        try {
            await navigator.clipboard.writeText(lesson.text);
            setMessage('Copied');
        } catch {
            setHighlight(false);
            requestAnimationFrame(() => {
                field.current?.focus();
                field.current?.select();
            });
            setMessage('Text selected. Use your device’s Copy command.');
        }
    }

    async function save() {
        if (lesson.state !== 'unchecked' || saving) return;
        const value = score.trim().replace(/\s*%$/, '').replace(',', '.');
        if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value) || Number(value) > 100) {
            setError('Enter the human percentage from 0 to 100.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Pangram-Text': lesson.sha256,
                    'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
                },
                body: JSON.stringify({ percent: Number(value) }),
            });
            if (!response.ok || response.redirected) throw new Error();
            const result = await response.json();
            if (result.state === 'changed') setError('The lesson changed. Refresh the page to get the new text.');
            else if (result.state === 'scored') saved(result);
            else throw new Error();
        } catch {
            setError('Could not save the score locally. Try again.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog
            ref={dialog}
            aria-label={title}
            onCancel={close}
            className="m-auto w-[min(40rem,94vw)] max-w-none rounded-2xl border border-rule bg-card p-5 font-sans text-base text-ink shadow-xl backdrop:bg-black/40"
        >
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">{title}</h2>
                <button
                    type="button"
                    aria-label="Close"
                    className="size-9 cursor-pointer rounded-full text-2xl hover:bg-paper-2"
                    onClick={close}
                >
                    ×
                </button>
            </div>
            {!standalone && (
                <p className="mt-2 text-sm text-ink-2">
                    {lesson.state === 'scored'
                        ? `Saved ${new Date(lesson.checkedAt).toLocaleString()} · ${lesson.percent}% human`
                        : 'Copy the text, paste it into Pangram, then enter the human percentage here.'}
                </p>
            )}
            <p className="mt-1 text-sm text-ink-2">
                {lesson.text.split(/\s+/).length.toLocaleString()} words
                {url.startsWith('/admin/concepts/') && ' · Simulation values come from fixed examples.'}
            </p>
            {lesson.anagramInstalled && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    <button className="btn btn-sm" type="button" disabled={running} onClick={() => void firstPass()}>
                        {running
                            ? 'Checking locally…'
                            : highlight
                              ? 'Show plain text'
                              : review
                                ? 'Show Anagram results'
                                : 'Check with Anagram'}
                    </button>
                    {!review && <span className="text-xs text-ink-2">Optional first pass on this Mac</span>}
                </div>
            )}
            {reviewError && (
                <p role="alert" className="mt-2 text-sm text-bias">
                    {reviewError}
                </p>
            )}
            {highlight && review && <AnagramReview result={review} text={lesson.text} />}
            <textarea
                hidden={highlight}
                aria-label="Saved lesson text"
                ref={field}
                className="my-3 h-[36dvh] w-full resize-none rounded-xl border border-rule bg-paper-2 p-3 text-sm leading-relaxed"
                readOnly
                value={lesson.text}
            />
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <button type="button" className="btn" onClick={() => void copyText()}>
                    Copy all text
                </button>
                {!standalone && (
                    <a
                        href="https://www.pangram.com/"
                        target="_blank"
                        rel="noreferrer"
                        className="underline underline-offset-4"
                    >
                        Open Pangram ↗
                    </a>
                )}
                <span role="status" className="text-ink-2">
                    {message}
                </span>
            </div>
            {!standalone && lesson.state === 'unchecked' && (
                <div className="mt-5 border-t border-rule pt-4 text-sm">
                    <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 font-semibold">
                            Human (%)
                            <input
                                className="w-24 rounded-lg border border-rule bg-paper-2 px-3 py-2 font-mono"
                                inputMode="decimal"
                                value={score}
                                onChange={(e) => setScore(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') void save();
                                }}
                            />
                        </label>
                        <button
                            type="button"
                            className="btn"
                            disabled={saving || !score.trim()}
                            onClick={() => void save()}
                        >
                            {saving ? 'Saving…' : 'Save score'}
                        </button>
                    </div>
                    <p className="mt-2 text-xs text-ink-2">Scores above 99% pass. Results are saved on this Mac.</p>
                    {error && (
                        <p role="alert" className="mt-2 text-bias">
                            {error}
                        </p>
                    )}
                </div>
            )}
        </dialog>
    );
}
