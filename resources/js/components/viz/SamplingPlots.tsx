import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { useId, useMemo } from 'react';
import type { Alternative } from '@/lib/pValues';
import { formatCutoff, WHISKER_MEAN, type whiskerIntervals } from '@/lib/studentT';
import { Axes, type Frame, frame, grid } from './chart';
import { useWidth } from './useWidth';

function Guides({ f, values }: { f: Frame; values: number[] }) {
    const tight = values.length === 2 && f.x(values[1]) - f.x(values[0]) < 60;
    return values.map((x, i) => (
        <g key={x}>
            <line
                x1={f.x(x)}
                x2={f.x(x)}
                y1={f.top}
                y2={f.bottom}
                className="stroke-ink"
                strokeWidth={1.5}
                strokeDasharray="4 4"
            />
            <text
                x={f.x(x)}
                y={f.top - 8}
                textAnchor={tight ? (i === 0 ? 'end' : 'start') : 'middle'}
                className="fill-ink font-mono text-xs"
            >
                {x > 0 && '+'}
                {formatCutoff(x)}
            </text>
        </g>
    ));
}

interface CriticalProps {
    scores: Float64Array;
    cutoff: number;
    side: Alternative;
    edge: number;
}

export function CriticalHistogram({ scores, cutoff, edge, side }: CriticalProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 460 ? 245 : 295;
    const bins = useMemo(() => {
        // Keep the two open-ended bins so all simulated statistics contribute.
        const interior = width < 460 ? 48 : 80;
        const counts = new Float64Array(interior + 2);
        for (const t of scores) {
            const i = 1 + Math.floor(((t + edge) * interior) / (2 * edge));
            counts[Math.min(interior + 1, Math.max(0, i))]++;
        }
        return counts;
    }, [scores, edge, width]);
    const top = Math.max(4, 4 * Math.ceil((Math.max(...bins) * 25) / scores.length));
    const outer = edge + (2 * edge) / (bins.length - 2);
    const f = frame(width, height, [-outer, outer], [0, top], { top: 34, left: 44, right: 24 });
    const id = useId();
    const label = formatCutoff(cutoff, side);
    const region = side === 'less' ? 'below' : side === 'greater' ? 'above' : 'outside';
    const left = side === 'greater' ? -outer : side === 'less' ? cutoff : -cutoff;
    const right = side === 'less' ? outer : cutoff;
    return (
        <div className="relative select-none" ref={ref} style={{ height }}>
            <svg
                width={width}
                height={height}
                className="absolute inset-0"
                role="img"
                aria-label={'Histogram of 10,000 simulated t-statistics. Red bars are ' + region + ' ' + label + '.'}
            >
                <defs>
                    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={f.x(left)} x2={f.x(right)}>
                        <stop offset="0" stopColor="var(--color-red)" />
                        <stop offset="0" stopColor="var(--color-series-1)" stopOpacity="0.8" />
                        <stop offset="1" stopColor="var(--color-series-1)" stopOpacity="0.8" />
                        <stop offset="1" stopColor="var(--color-red)" />
                    </linearGradient>
                </defs>
                <Axes
                    frame={f}
                    xTicks={grid(-edge, edge, width < 460 ? 5 : 9)}
                    formatX={(v) => (v === -edge ? '≤−' + edge : v === edge ? '≥' + edge : String(v))}
                    yTicks={grid(0, top, 5)}
                    formatY={(v) => v + '%'}
                    xLabel="t-statistic"
                    yLabel="Samples"
                    rules={grid(0, top, 5).slice(1)}
                />
                {Array.from(bins, (count, i) => {
                    const w = (f.right - f.left) / bins.length;
                    const y = f.y((100 * count) / scores.length);
                    return (
                        <rect
                            key={i}
                            x={f.left + i * w}
                            y={y}
                            width={Math.max(1, w - 1)}
                            height={f.bottom - y}
                            fill={'url(#' + id + ')'}
                        />
                    );
                })}
                <Guides f={f} values={side === 'two-sided' ? [-cutoff, cutoff] : [cutoff]} />
            </svg>
        </div>
    );
}

interface WhiskerPlotProps {
    intervals: ReturnType<typeof whiskerIntervals>;
    span: number;
    cutoff: number;
    method: string;
    count: number;
    misses: number;
    longer?: number;
}

export function WhiskerIntervals({ intervals, span, cutoff, method, count, misses, longer }: WhiskerPlotProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = 258;
    const length = measurement(useUnits(), 'cm');
    const f = frame(width, height, [WHISKER_MEAN - span, WHISKER_MEAN + span], [0, 8], {
        left: 49,
        right: 22,
        top: 25,
        bottom: 26,
    });
    const latest = intervals[0];
    const rate = count ? ((100 * misses) / count).toFixed(2) + '%' : '—';
    return (
        <figure className="min-w-0">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-1">
                <strong className="text-ink">{method}</strong>
                <span className="text-xs tabular-nums">95% CI · ±{cutoff.toFixed(3)} SE</span>
            </figcaption>
            <div className="relative" style={{ height }} ref={ref}>
                <svg
                    role="img"
                    aria-label={
                        method +
                        ' confidence intervals for mean whisker length. ' +
                        misses +
                        ' of ' +
                        count +
                        ` miss ${length.format(WHISKER_MEAN)}.`
                    }
                    width={width}
                    height={height}
                    className="absolute inset-0"
                >
                    <text x={f.left - 10} y={15} textAnchor="end" className="fill-ink-2 font-mono text-xs">
                        #
                    </text>
                    <text x={f.x(WHISKER_MEAN)} y={15} textAnchor="middle" className="fill-ink font-mono text-xs">
                        {length.format(WHISKER_MEAN)}
                    </text>
                    {Array.from({ length: 8 }, (_, i) => (
                        <line
                            key={i}
                            x1={f.left}
                            x2={f.right}
                            y1={f.y(i + 0.5)}
                            y2={f.y(i + 0.5)}
                            className="stroke-rule"
                        />
                    ))}
                    <line
                        x1={f.x(WHISKER_MEAN)}
                        x2={f.x(WHISKER_MEAN)}
                        y1={f.top}
                        y2={f.bottom}
                        className="stroke-ink"
                        strokeDasharray="3 4"
                        strokeWidth={1.5}
                    />
                    {intervals.map(({ number, center, half, misses }, i) => {
                        const y = f.y(7.5 - i);
                        return (
                            <g key={number} className={misses ? 'text-red' : 'text-series-1'}>
                                <title>
                                    Sample {number}, mean {length.format(center)}, 95% CI {length.number(center - half)}{' '}
                                    to {length.format(center + half)}
                                </title>
                                <text
                                    x={f.left - 10}
                                    y={y + 4}
                                    textAnchor="end"
                                    className="fill-ink-2 font-mono text-xs"
                                >
                                    {number}
                                </text>
                                <line
                                    x1={f.x(center - half)}
                                    x2={f.x(center + half)}
                                    y1={y}
                                    y2={y}
                                    stroke="currentColor"
                                    strokeWidth={3}
                                    strokeLinecap="round"
                                />
                                <circle cx={f.x(center)} cy={y} r={4.5} fill="currentColor" />
                            </g>
                        );
                    })}
                    {[-span, 0, span].map((x) => (
                        <text
                            key={x}
                            x={f.x(WHISKER_MEAN + x)}
                            y={height - 7}
                            textAnchor="middle"
                            className="fill-ink-2 font-mono text-xs"
                        >
                            {length.number(WHISKER_MEAN + x, 1)}
                        </text>
                    ))}
                </svg>
            </div>
            {longer === undefined ? (
                <div className="flex flex-wrap items-baseline justify-between gap-1 border-t border-rule py-2 text-sm tabular-nums">
                    <span>Coverage</span>
                    <span>
                        {(count - misses).toLocaleString('en-US')} of {count.toLocaleString('en-US')}{' '}
                        <strong className="ml-1 text-series-1">
                            {count ? ((100 * (count - misses)) / count).toFixed(2) + '%' : '—'}
                        </strong>
                    </span>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-baseline justify-between gap-1 border-t border-rule py-2 text-sm tabular-nums">
                        <span>Miss rate · all samples</span>
                        <span>
                            {misses.toLocaleString('en-US')} of {count.toLocaleString('en-US')}{' '}
                            <strong className="ml-1 text-bias">{rate}</strong>
                        </span>
                    </div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-sm tabular-nums">
                        <span>Falsely concluded “longer”</span>
                        <strong>{count ? ((100 * longer) / count).toFixed(2) + '%' : '—'}</strong>
                    </div>
                </>
            )}
            <div className="text-center text-xs tabular-nums">
                {latest ? 'Sample #' + latest.number + ' · ' : ''}95% CI{' '}
                {latest
                    ? length.number(latest.center - latest.half) + ' to ' + length.format(latest.center + latest.half)
                    : '—'}
            </div>
        </figure>
    );
}
