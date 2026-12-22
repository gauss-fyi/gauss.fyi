import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { differences, highlightedWords, type Comparison, type Difference } from '@/lib/productionCopy';

const pill =
    'cursor-pointer rounded-full border border-rule px-3 py-1 font-mono text-xs text-ink-2 hover:border-ink hover:text-ink';
interface Props {
    editUrl: string;
    draft: boolean;
    unsaved?: boolean;
    batch?: number;
}

export function ProductionCopy(props: Props) {
    const { localEditor, content, page, blocks } = usePage().props;
    if (!localEditor) return null;
    if (props.unsaved) return <span className={pill}>Save edits to compare</span>;
    const url = props.editUrl + '/production-copy' + (props.draft ? '?draft=1' : '');
    return <Check key={url} url={url} copy={content ?? blocks ?? page} draft={props.draft} batch={props.batch} />;
}

function Check({ url, copy, draft, batch }: { url: string; copy: unknown; draft: boolean; batch?: number }) {
    const [retry, setRetry] = useState(0);
    const [open, setOpen] = useState(false);
    const [result, setResult] = useState<{ url: string; changes: Difference[] | null } | 'failed'>();
    const active = batch === undefined || batch > 0 || retry > 0;
    useEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        setOpen(false);
        setResult(undefined);
        async function load() {
            const response = await fetch(url, {
                signal: controller.signal,
                headers: { Accept: 'application/json' },
                cache: 'no-store',
            });
            if (!response.ok || response.redirected) throw new Error();
            const data: Comparison = await response.json();
            if (!controller.signal.aborted)
                setResult({
                    url: data.url,
                    changes: data.production ? differences(data.local, data.production) : null,
                });
        }
        void load().catch(() => {
            if (!controller.signal.aborted) setResult('failed');
        });
        return () => controller.abort();
    }, [active, url, copy, retry, batch]);
    const refresh = () => setRetry((n) => n + 1);
    if (!active || result === 'failed')
        return (
            <button type="button" className={pill} onClick={refresh}>
                {active ? 'Retry production comparison' : 'Compare with production'}
            </button>
        );
    if (!result) return <span className={pill}>Checking production…</span>;
    const { changes } = result;
    if (!changes)
        return (
            <button type="button" className={pill} onClick={refresh} title="Check again">
                No public page
            </button>
        );
    return (
        <>
            <button
                type="button"
                aria-haspopup="dialog"
                className={pill + (changes.length ? ' border-series-2/60 bg-series-2/10 font-semibold text-ink' : '')}
                onClick={() => setOpen(true)}
            >
                {changes.length ? 'Production differs · ' + changes.length : 'CMS copy matches production'}
            </button>
            {open && (
                <ComparisonDialog
                    url={result.url}
                    changes={changes}
                    draft={draft}
                    refresh={refresh}
                    close={() => setOpen(false)}
                />
            )}
        </>
    );
}

function ComparisonDialog({
    url,
    changes,
    draft,
    refresh,
    close,
}: {
    url: string;
    changes: Difference[];
    draft: boolean;
    refresh: () => void;
    close: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const el = dialog.current!;
        el.showModal();
        return () => el.close();
    }, []);
    const local = draft ? 'Saved local draft' : 'Local';
    return (
        <dialog
            ref={dialog}
            aria-label="Compare with production"
            onCancel={close}
            className="m-auto max-h-[88dvh] w-[min(68rem,95vw)] max-w-none rounded-3xl border border-rule bg-card p-0 text-ink shadow-xl backdrop:bg-black/40"
        >
            <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-card px-5 py-4">
                <h2 className="text-lg font-bold">Compare with production</h2>
                <div className="flex items-center gap-3 text-sm">
                    <a className="underline underline-offset-4" href={url} target="_blank" rel="noreferrer">
                        Open live page ↗
                    </a>
                    <button type="button" className={pill} onClick={refresh}>
                        Check again
                    </button>
                    <button
                        type="button"
                        aria-label="Close comparison"
                        className="cursor-pointer px-2 text-2xl"
                        onClick={close}
                    >
                        ×
                    </button>
                </div>
            </header>
            <div className="space-y-5 p-5">
                <p className="text-sm text-ink-2">
                    This compares saved CMS text with the public page on gauss.fyi. Text built into the app can differ
                    even when the CMS fields match.
                </p>
                {!changes.length && <p>No differences in saved CMS text.</p>}
                {changes.map(({ heading, production, local: here }, index) => {
                    const parts = highlightedWords(production, here);
                    return (
                        <section key={index} className="space-y-2">
                            <h3 className="font-semibold">{heading}</h3>
                            <div className="grid gap-2 md:grid-cols-2">
                                {[production, here].map((text, side) => (
                                    <div key={side} className="min-w-0 rounded-xl bg-paper-2 p-3">
                                        <div className="mb-2 font-mono text-xs font-semibold text-ink-2">
                                            {side ? local : 'Production'}
                                        </div>
                                        <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
                                            {!text ? (
                                                <em className="text-ink-2">No corresponding text</em>
                                            ) : !parts ? (
                                                text
                                            ) : (
                                                parts.map((part, i) => {
                                                    if (side ? part.removed : part.added) return null;
                                                    return part.added || part.removed ? (
                                                        <mark
                                                            key={i}
                                                            className={
                                                                side
                                                                    ? 'bg-series-1/20 text-ink'
                                                                    : 'bg-series-2/25 text-ink'
                                                            }
                                                        >
                                                            {part.value}
                                                        </mark>
                                                    ) : (
                                                        part.value
                                                    );
                                                })
                                            )}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
        </dialog>
    );
}
