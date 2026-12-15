import { useState } from 'react';
import { VISIBLE_TRIALS, type compareTrials } from '@/lib/studentT';

const fixed = (value: number) =>
    (Math.abs(value) < 0.05 && value !== 0 ? value.toPrecision(2) : value.toFixed(1)).replace('-', '−');
type Props = ReturnType<typeof compareTrials> & { df: number };
const names = ['Normal', 'Student’s t'];

function FalsePositiveRates({ methods, count }: Pick<Props, 'methods' | 'count'>) {
    const rates = methods.map(({ errors }) => (count ? (100 * errors) / count : 0));
    const highest = Math.max(...rates);
    const limit = highest <= 15 ? 15 : highest <= 20 ? 20 : highest <= 40 ? 40 : 100;
    const ticks = limit === 15 ? 3 : 4;
    const target = `${(5 / limit) * 100}%`;

    return (
        <div className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
                <strong className="text-base text-ink sm:text-lg">False positives</strong>
                <span className="text-xs text-ink-2 tabular-nums">
                    {count.toLocaleString('en-US')} {count === 1 ? 'trial' : 'trials'} · Equal population means
                </span>
            </div>
            <div className="relative isolate mt-4 pt-6">
                <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-ink"
                    style={{ left: `max(2rem, ${target})` }}
                >
                    5% target
                </span>
                {methods.map(({ errors }, i) => (
                    <div className="mt-4 first-of-type:mt-0" key={names[i]}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-1">
                            <strong className="relative z-10 bg-card pr-1 text-sm text-ink">{names[i]}</strong>
                            <div className="relative z-10 flex items-baseline gap-2 bg-card pl-1 tabular-nums">
                                {count > 0 && (
                                    <span className="text-xs text-ink-2">
                                        {errors.toLocaleString('en-US')} of {count.toLocaleString('en-US')}
                                    </span>
                                )}
                                <strong className="font-mono text-base text-ink">
                                    {count ? rates[i].toFixed(2) + '%' : '—'}
                                </strong>
                            </div>
                        </div>
                        <div
                            className="relative h-5 rounded bg-paper-2"
                            role="img"
                            aria-label={
                                count
                                    ? `${names[i]} false positives: ${rates[i].toFixed(2)}% against a 5% target`
                                    : `${names[i]} false positives: no trials yet`
                            }
                        >
                            <div
                                className="h-full rounded bg-red motion-safe:transition-[width] motion-safe:duration-150"
                                style={{ width: `${(rates[i] / limit) * 100}%` }}
                            />
                        </div>
                    </div>
                ))}
                <div
                    className="pointer-events-none absolute top-5 bottom-6 -translate-x-1/2 border-l-2 border-dashed border-ink"
                    style={{ left: target }}
                />
                <div className="relative mt-2 h-4 font-mono text-xs text-ink-2">
                    {Array.from({ length: ticks + 1 }, (_, i) => (
                        <span
                            key={i}
                            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
                            style={{ left: `${(100 * i) / ticks}%` }}
                        >
                            {(limit * i) / ticks}%
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function TrialIntervals({ methods, span, count, df }: Props) {
    const [selected, setSelected] = useState<number>();
    const rows = methods[0].intervals;
    const active = rows.find((row) => row.number === selected) ?? rows[rows.length - 1];
    const position = (value: number) => Math.max(0, Math.min(100, 50 + (50 * value) / span));
    return (
        <div className="min-w-0">
            <div className="grid grid-cols-2 divide-x divide-rule">
                {methods.map((method, index) => {
                    const { cutoff, intervals } = method;
                    return (
                        <div
                            key={index}
                            className="row-span-3 grid min-w-0 grid-rows-subgrid first:pr-2 last:pl-2 sm:first:pr-5 sm:last:pl-5"
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                <strong className="text-base text-ink sm:text-lg">{names[index]}</strong>
                                <span className="font-mono text-xs text-ink-2">±{cutoff.toFixed(3)} SE</span>
                            </div>
                            <div className="mb-2 text-xs text-ink-2">
                                {index === 0 ? 'z cutoff' : `t cutoff · ${df} df`}
                            </div>
                            <div className="mx-1 mt-4">
                                <div className="relative">
                                    <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-dashed border-ink-3" />
                                    <div className="relative" style={{ height: `${VISIBLE_TRIALS * 1.5}rem` }}>
                                        {intervals
                                            .slice()
                                            .reverse()
                                            .map(({ number, mean, half, rejects }, i) => (
                                                <button
                                                    type="button"
                                                    key={number}
                                                    aria-label={`Trial ${number}, ${names[index]}, ${fixed(mean - half)} to ${fixed(mean + half)} points, ${rejects ? 'incorrect' : 'correct'} decision`}
                                                    aria-pressed={number === active.number}
                                                    onPointerEnter={() => setSelected(number)}
                                                    onFocus={() => setSelected(number)}
                                                    onClick={() => setSelected(number)}
                                                    style={{ transform: `translateY(${i * 100}%)` }}
                                                    className={`absolute inset-x-0 top-0 h-6 w-full cursor-pointer rounded-sm motion-safe:transition-transform motion-safe:duration-150 aria-pressed:bg-ink/10 ${rejects ? 'text-red' : 'text-series-1'}`}
                                                >
                                                    <span
                                                        className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current"
                                                        style={{
                                                            left: `${position(mean - half)}%`,
                                                            right: `${100 - position(mean + half)}%`,
                                                        }}
                                                    />
                                                    {mean - half < -span && (
                                                        <span className="absolute left-0 top-1/2 size-2 -translate-y-1/2 rotate-45 border-b-2 border-l-2" />
                                                    )}
                                                    {mean + half > span && (
                                                        <span className="absolute right-0 top-1/2 size-2 -translate-y-1/2 rotate-45 border-t-2 border-r-2" />
                                                    )}
                                                    <span
                                                        className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                                                        style={{ left: `${position(mean)}%` }}
                                                    />
                                                </button>
                                            ))}
                                    </div>
                                </div>
                                <div className="flex justify-between pt-1 font-mono text-xs text-ink-2">
                                    <span>−{fixed(span)}</span>
                                    <span className="font-bold text-ink">0</span>
                                    <span>+{fixed(span)}</span>
                                </div>
                                <div className="mt-1 text-center text-xs text-ink-2">Mean difference (points)</div>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-4 rounded-xl bg-paper-2 p-3 text-center text-sm tabular-nums">
                <div className="font-semibold text-ink">
                    Trial {active?.number.toLocaleString('en-US') ?? '—'} · New curriculum{' '}
                    {active?.newMean.toFixed(3) ?? '—'} · Existing curriculum {active?.existingMean.toFixed(3) ?? '—'}
                </div>
                <div className="mt-1 text-ink-2">
                    Mean difference {active?.mean.toFixed(3) ?? '—'} points · Test statistic{' '}
                    {active?.statistic.toFixed(3) ?? '—'}
                </div>
                <div className="mt-2 grid grid-cols-2 divide-x divide-rule">
                    {methods.map(({ intervals }, i) => {
                        const interval = active && intervals[active.number - rows[0].number];
                        return (
                            <div key={i} className="px-1">
                                <div>{names[i]} 95% CI</div>
                                <div className="font-mono text-xs sm:text-sm">
                                    {interval
                                        ? `${fixed(interval.mean - interval.half)} to ${fixed(interval.mean + interval.half)}`
                                        : '—'}
                                </div>
                                <div
                                    className={interval?.rejects ? 'font-semibold text-red' : 'font-semibold text-ink'}
                                >
                                    {!interval ? '—' : interval.rejects ? 'Reject H₀' : 'Do not reject H₀'}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            <FalsePositiveRates methods={methods} count={count} />
        </div>
    );
}
