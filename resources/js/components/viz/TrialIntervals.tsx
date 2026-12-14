import { useState } from 'react';
import { VISIBLE_TRIALS, type compareTrials } from '@/lib/studentT';
import { useWidth } from './useWidth';

const fixed = (value: number) =>
    (Math.abs(value) < 0.05 && value !== 0 ? value.toPrecision(2) : value.toFixed(1)).replace('-', '−');
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
type Props = ReturnType<typeof compareTrials> & { count: number; expected: number[]; df: number };

function TrialPile({
    method,
    range,
    peak,
    name,
}: {
    method: Props['methods'][number];
    range: number;
    peak: number;
    name: string;
}) {
    const [ref, width] = useWidth<HTMLDivElement>(300);
    const {
        cutoff,
        histogram: { counts, center, inside, width: binWidth },
    } = method;
    const height = 148;
    const scale = width / (2 * range);
    const binPx = binWidth * scale;
    const step = Math.min(binPx, height / peak);
    const dots = step >= 3;
    return (
        <div ref={ref} className="mt-5">
            <svg
                width="100%"
                height={height + 24}
                role="img"
                aria-label={`${name} trial counts by test statistic. False positives fall below −${cutoff.toFixed(3)} or above +${cutoff.toFixed(3)}.`}
                className="border-b border-rule"
            >
                {Array.from(counts, (total, bin) => {
                    const rejects = Math.abs(bin - center) > inside;
                    const x = width / 2 + (bin - center) * binPx;
                    return (
                        <g
                            key={bin}
                            transform={`translate(${x}, ${height + 23})`}
                            className={rejects ? 'fill-red' : 'fill-series-1'}
                        >
                            <title>{`${total.toLocaleString('en-US')} ${total === 1 ? 'trial' : 'trials'}${rejects ? ' (false positives)' : ''}`}</title>
                            {dots ? (
                                Array.from({ length: total }, (_, i) => (
                                    <circle key={i} cy={-step * (i + 0.5)} r={step * 0.44} />
                                ))
                            ) : (
                                <rect x={-binPx * 0.43} width={binPx * 0.86} y={-step * total} height={step * total} />
                            )}
                        </g>
                    );
                })}
                {[-cutoff, cutoff].map((value) => {
                    const x = width / 2 + value * scale;
                    const labelWidth = width < 220 ? 20 : 25;
                    const labelX = Math.max(
                        labelWidth,
                        Math.min(
                            width - labelWidth,
                            width / 2 + Math.sign(value) * Math.max(labelWidth + 2, cutoff * scale),
                        ),
                    );
                    return (
                        <g key={value}>
                            <line
                                x1={x}
                                x2={x}
                                y1={20}
                                y2={height + 23}
                                strokeDasharray="4 3"
                                strokeWidth={1.5}
                                className="stroke-ink"
                            />
                            <text
                                x={labelX}
                                y={13}
                                textAnchor="middle"
                                className="fill-ink font-mono font-semibold"
                                fontSize={width < 220 ? 11 : 12}
                            >
                                {value < 0 ? '−' : '+'}
                                {cutoff.toFixed(width < 220 ? 2 : 3)}
                            </text>
                        </g>
                    );
                })}
            </svg>
            <div className="flex justify-between pt-1 font-mono text-xs text-ink-2">
                <span>−{range}</span>
                <span>0</span>
                <span>+{range}</span>
            </div>
        </div>
    );
}

export function TrialIntervals({ methods, span, range, count, expected, df }: Props) {
    const [selected, setSelected] = useState<number>();
    const rows = methods[0].intervals;
    const active = rows.find((row) => row.number === selected) ?? rows[rows.length - 1];
    const position = (value: number) => Math.max(0, Math.min(100, 50 + (50 * value) / span));
    const peak = Math.max(...methods.flatMap(({ histogram }) => Array.from(histogram.counts)));
    const names = ['Normal', 'Student’s t'];
    return (
        <div className="min-w-0">
            <div className="grid grid-cols-2 divide-x divide-rule">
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
                                <TrialPile method={method} range={range} peak={peak} name={names[index]} />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-1 text-center text-xs text-ink-2">Test statistic (mean difference ÷ estimated SE)</div>
            <div className="mt-4 rounded-xl bg-paper-2 p-3 text-center text-sm tabular-nums">
                <div className="font-semibold text-ink">
                    Trial {active.number.toLocaleString('en-US')} · Mean {fixed(active.mean)} mmHg · Test statistic{' '}
                    {active.statistic.toFixed(3)}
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
