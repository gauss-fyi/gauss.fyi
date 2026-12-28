import { Fragment, useEffect, useRef, useState } from 'react';

export interface Review {
    state: 'reviewed';
    verdict: 'Human' | 'Mixed' | 'AI' | null;
    aiShare: number | null;
    coverage: number;
    ranges: { start: number; end: number; label: 'AG' | 'AA' }[];
}

const percentage = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

export function AnagramReview({ result, text }: { result: Review; text: string }) {
    const [index, setIndex] = useState(0);
    const current = useRef<HTMLElement>(null);
    const { ranges, verdict, aiShare, coverage } = result;
    useEffect(() => {
        current.current?.scrollIntoView({ block: 'center' });
    }, [index]);

    return (
        <div className="my-3 text-sm">
            <div role="status">
                {verdict && aiShare !== null ? (
                    <>
                        <strong>Anagram · {verdict}</strong> · {percentage.format(aiShare)} weighted AI share ·{' '}
                        {percentage.format(coverage)} of text assessed
                    </>
                ) : (
                    'Anagram couldn’t score this copy. It needs at least 50 words of continuous English prose.'
                )}
            </div>
            <p className="mt-1 text-xs text-ink-2">
                Anagram counts AI-assisted text at half weight. This estimate is separate from the Pangram score.
            </p>
            {ranges.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span aria-live="polite">
                        {index + 1} of {ranges.length} · {ranges[index].label === 'AG' ? 'AI-generated' : 'AI-assisted'}
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            className="btn btn-sm"
                            disabled={index === 0}
                            onClick={() => setIndex(index - 1)}
                        >
                            Previous flag
                        </button>
                        <button
                            type="button"
                            className="btn btn-sm"
                            disabled={index + 1 === ranges.length}
                            onClick={() => setIndex(index + 1)}
                        >
                            Next flag
                        </button>
                    </div>
                </div>
            )}
            <div
                className="mt-2 h-[32dvh] overflow-y-auto whitespace-pre-wrap wrap-anywhere rounded-xl border border-rule bg-paper-2 p-3 leading-relaxed"
                tabIndex={0}
                role="region"
                aria-label="Anagram highlights"
            >
                {ranges.map(({ start, end, label }, i) => (
                    <Fragment key={start}>
                        {text.slice(i ? ranges[i - 1].end : 0, start)}
                        <mark
                            ref={i === index ? current : null}
                            title={label === 'AG' ? 'AI-generated' : 'AI-assisted'}
                            className={`text-ink ${label === 'AG' ? 'bg-red-400/30' : 'bg-amber-400/30'} ${index === i ? 'underline decoration-2' : ''}`}
                        >
                            {text.slice(start, end)}
                        </mark>
                    </Fragment>
                ))}
                {text.slice(ranges.at(-1)?.end ?? 0)}
            </div>
        </div>
    );
}
