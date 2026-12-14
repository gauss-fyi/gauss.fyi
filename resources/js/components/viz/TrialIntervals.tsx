import { useState } from 'react';
import { VISIBLE_TRIALS, type TrialInterval, type compareTrials } from '@/lib/studentT';
import { useWidth } from './useWidth';

const fixed = (value: number) =>
    (Math.abs(value) < 0.05 && value !== 0 ? value.toPrecision(2) : value.toFixed(1)).replace('-', '−');
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
type Props = ReturnType<typeof compareTrials> & { expected: number[]; df: number };

const HEIGHT = 400;
const grid = Array.from({ length: 21 }, (_, i) => i * 5);

function RankedTrials({
    method,
    ranked,
    range,
    first,
    name,
    active,
}: Pick<Props, 'ranked' | 'range'> & {
    method: Props['methods'][number];
    first: boolean;
    name: string;
    active: TrialInterval;
}) {
    const [ref, width] = useWidth<HTMLDivElement>(300);
    const { cutoff, errors } = method;
    const x = (value: number) => Math.min(value / range, 1) * width;
    const crowded = x(cutoff) < 32 || width - x(cutoff) < 48;
    const y = (rank: number) => (rank / ranked.length) * HEIGHT;
    // Keep exact ranks at the decision boundary. At high counts, sample the
    // outline once per pixel within each color instead of drawing hidden rows.
    function bars(start: number, end: number) {
        const steps = Math.min(end - start, Math.ceil(y(end - start)));
        const gap = y(1) >= 4 ? 1 : 0;
        let path = '';
        for (let i = 0; i < steps; i++) {
            const a = start + ((end - start) * i) / steps;
            const b = start + ((end - start) * (i + 1)) / steps;
            const value = ranked[Math.floor((a + b) / 2)];
            path += `M0,${y(a) + gap / 2}H${x(value)}V${y(b) - gap / 2}H0Z`;
        }
        return path;
    }
    return (
        <div ref={ref} className="relative mt-6">
            <svg
                width="100%"
                height={HEIGHT}
                className="overflow-visible"
                role="img"
                aria-label={`${name}. ${errors.toLocaleString('en-US')} of ${ranked.length.toLocaleString('en-US')} trials exceed ${cutoff.toFixed(3)}. Ranked by absolute test statistic, largest first. The dashed horizontal line marks 5%.`}
            >
                <path d={bars(0, errors)} className="fill-red" />
                <path d={bars(errors, ranked.length)} className="fill-series-1" />
                {grid.map((percent) => {
                    const target = percent === 5;
                    const major = percent % 10 === 0;
                    const at = (percent * HEIGHT) / 100;
                    return (
                        <g key={percent}>
                            <line
                                x1={first ? (major ? -6 : -3) : 0}
                                x2={width}
                                y1={at}
                                y2={at}
                                className={target ? 'stroke-ink' : major ? 'stroke-ink/25' : 'stroke-ink/10'}
                                strokeDasharray={target ? '6 3' : undefined}
                                strokeWidth={target ? 2 : 1}
                            />
                            {first && (major || target) && (
                                <text
                                    x={-9}
                                    y={at}
                                    dy="0.35em"
                                    textAnchor="end"
                                    className={`font-mono text-[11px] ${target ? 'fill-ink font-bold' : 'fill-ink-2'}`}
                                >
                                    {percent}%
                                </text>
                            )}
                        </g>
                    );
                })}
                <line
                    x1={x(cutoff)}
                    x2={x(cutoff)}
                    y1={0}
                    y2={HEIGHT}
                    strokeWidth={1.5}
                    strokeDasharray="3 4"
                    className="stroke-ink/75"
                />
                <circle
                    cx={x(Math.abs(active.statistic))}
                    cy={y(active.rank - 0.5)}
                    r={4}
                    strokeWidth={2}
                    className="fill-ink stroke-card"
                />
            </svg>
            <div className={`relative mt-1 flex justify-between font-mono text-xs text-ink-2 ${crowded ? 'pt-4' : ''}`}>
                <span>0</span>
                <span className="absolute top-0 -translate-x-1/2 font-semibold text-ink" style={{ left: x(cutoff) }}>
                    {cutoff.toFixed(width < 220 ? 2 : 3)}
                </span>
                <span>≥{range}</span>
            </div>
        </div>
    );
}

export function TrialIntervals({ methods, span, range, ranked, expected, df }: Props) {
    const [selected, setSelected] = useState<number>();
    const rows = methods[0].intervals;
    const active = rows.find((row) => row.number === selected) ?? rows[rows.length - 1];
    const position = (value: number) => Math.max(0, Math.min(100, 50 + (50 * value) / span));
    const count = ranked.length;
    const names = ['Normal', 'Student’s t'];
    return (
        <div className="min-w-0">
            <div className="grid grid-cols-2 divide-x divide-rule pl-9 sm:pl-11">
                {methods.map((method, index) => {
                    const { cutoff, errors, intervals } = method;
                    return (
                        <div
                            key={index}
                            className="row-span-6 grid min-w-0 grid-rows-subgrid first:pr-2 last:pl-2 sm:first:pr-5 sm:last:pl-5"
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                <strong className="text-base text-ink sm:text-lg">{names[index]}</strong>
                                <span className="font-mono text-xs text-ink-2">±{cutoff.toFixed(3)} SE</span>
                            </div>
                            <div className="mb-2 text-xs text-ink-2">
                                {index === 0 ? 'z cutoff' : `t cutoff · ${df} df`}
                            </div>
                            <div className="text-sm font-medium">False positives</div>
                            <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                                <strong className="text-2xl text-red sm:text-3xl">{pct(errors / count)}</strong>
                                <span className="text-xs text-ink-2">
                                    {errors.toLocaleString('en-US')} of {count.toLocaleString('en-US')}
                                </span>
                            </div>
                            <div className="text-sm tabular-nums">Expected {pct(expected[index])}</div>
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
                                                    aria-label={`Trial ${number}, ${names[index]}, ${fixed(mean - half)} to ${fixed(mean + half)} mmHg, ${rejects ? 'incorrect' : 'correct'} decision`}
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
                                <div className="mt-1 text-center text-xs text-ink-2">Mean difference (mmHg)</div>
                                <RankedTrials
                                    method={method}
                                    ranked={ranked}
                                    range={range}
                                    first={index === 0}
                                    name={names[index]}
                                    active={active}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-1 text-center text-xs text-ink-2">Absolute test statistic</div>
            <div className="mt-4 rounded-xl bg-paper-2 p-3 text-center text-sm tabular-nums">
                <div className="font-semibold text-ink">
                    Trial {active.number.toLocaleString('en-US')} · Rank {active.rank.toLocaleString('en-US')} · Mean{' '}
                    {fixed(active.mean)} mmHg · Test statistic {active.statistic.toFixed(3)}
                </div>
                <div className="mt-2 grid grid-cols-2 divide-x divide-rule">
                    {methods.map(({ intervals }, i) => {
                        const { mean, half, rejects } = intervals[active.number - rows[0].number];
                        return (
                            <div key={i} className="px-1">
                                <div>{names[i]} 95% CI</div>
                                <div className="font-mono text-xs sm:text-sm">
                                    {fixed(mean - half)} to {fixed(mean + half)}
                                </div>
                                <div className={rejects ? 'font-semibold text-red' : 'font-semibold text-ink'}>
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
