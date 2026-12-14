import { useState } from 'react';
import type { compareTrials } from '@/lib/studentT';

const fixed = (value: number) =>
    (Math.abs(value) < 0.05 && value !== 0 ? value.toPrecision(2) : value.toFixed(1)).replace('-', '−');
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
type Props = ReturnType<typeof compareTrials> & { count: number; expected?: number[]; df: number };

export function TrialIntervals({ methods, span, count, expected, df }: Props) {
    const [selected, setSelected] = useState<number>();
    const rows = methods[0].intervals;
    const active = rows.find((row) => row.number === selected) ?? rows[rows.length - 1];
    const type = expected ? 'False positives' : 'False negatives';
    const names = ['Normal', 'Student’s t'];
    return (
        <div className="min-w-0">
            <div className="grid grid-cols-2 divide-x divide-rule">
                {methods.map(({ cutoff, errors, intervals }, index) => {
                    return (
                        <div
                            key={index}
                            className="row-span-6 grid min-w-0 grid-rows-subgrid first:pr-2 last:pl-2 sm:first:pr-5 sm:last:pl-5"
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                <strong className="text-base text-ink sm:text-lg">{names[index]}</strong>
                                <span className="font-mono text-xs text-ink-2">±{cutoff.toFixed(3)} SE</span>
                            </div>
                            <div className="mb-2 text-xs text-ink-2">{index === 0 ? 'Normal cutoff' : `${df} df`}</div>
                            <div className="text-sm font-medium">{type}</div>
                            <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                                <strong className="text-2xl text-red sm:text-3xl">{pct(errors / count)}</strong>
                                <span className="text-xs text-ink-2">
                                    {errors.toLocaleString('en-US')} of {count.toLocaleString('en-US')}
                                </span>
                            </div>
                            <div className="text-sm tabular-nums">
                                {expected ? `Expected ${pct(expected[index])}` : `Power ${pct(1 - errors / count)}`}
                            </div>
                            <div className="mx-1 mt-4">
                                <div className="relative border-b border-rule">
                                    <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-dashed border-ink-3" />
                                    {intervals.map(({ number, mean, half, error }) => (
                                        <button
                                            type="button"
                                            key={number}
                                            aria-label={`Trial ${number}, ${names[index]}, ${fixed(mean - half)} to ${fixed(mean + half)} mmHg, ${error ? 'incorrect' : 'correct'} decision`}
                                            aria-pressed={number === active.number}
                                            onPointerEnter={() => setSelected(number)}
                                            onFocus={() => setSelected(number)}
                                            onClick={() => setSelected(number)}
                                            className={`relative block h-5 w-full max-sm:h-6 cursor-pointer rounded-sm aria-pressed:bg-ink/10 ${error ? 'text-red' : 'text-series-1'}`}
                                        >
                                            <span
                                                className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current"
                                                style={{
                                                    left: `${50 + (50 * (mean - half)) / span}%`,
                                                    width: `${(100 * half) / span}%`,
                                                }}
                                            />
                                            <span
                                                className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                                                style={{ left: `${50 + (50 * mean) / span}%` }}
                                            />
                                        </button>
                                    ))}
                                </div>
                                <div className="flex justify-between pt-1 font-mono text-xs text-ink-2">
                                    <span>−{span}</span>
                                    <span className="font-bold text-ink">0</span>
                                    <span>+{span}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-1 text-center text-xs text-ink-2">Mean blood pressure reduction (mmHg)</div>
            <div className="mt-4 rounded-xl bg-paper-2 p-3 text-center text-sm tabular-nums">
                <div className="font-semibold text-ink">
                    Trial {active.number.toLocaleString('en-US')} · Mean {fixed(active.mean)} mmHg
                </div>
                <div className="mt-2 grid grid-cols-2 divide-x divide-rule">
                    {methods.map(({ intervals }, i) => {
                        const { mean, half, rejects, error } = intervals[active.number - rows[0].number];
                        return (
                            <div key={i} className="px-1">
                                <div>{names[i]} 95% CI</div>
                                <div className="font-mono text-xs sm:text-sm">
                                    {fixed(mean - half)} to {fixed(mean + half)}
                                </div>
                                <div className={error ? 'font-semibold text-red' : 'font-semibold text-ink'}>
                                    {rejects ? 'Reject H₀' : 'Do not reject H₀'}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
