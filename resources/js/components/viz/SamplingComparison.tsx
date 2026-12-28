import { ticks } from 'd3-array';
import { useMemo } from 'react';
import { percent } from '@/lib/probability';
import { Axes, Curve, frame, grid } from './chart';
import { useWidth } from './useWidth';

interface Props {
    values: Float64Array;
    frequencies?: number[];
    sampleUnit?: string;
    formatX?: (x: number) => string;
    domain: [number, number];
    bins: number;
    label: string;
    reference: string;
    cdf: (points: number[]) => Float64Array;
    estimateDensity?: (values: Float64Array, points: number[]) => Float64Array;
    cutoffs?: number;
    discrete?: boolean;
    compact?: boolean;
}

export function SamplingComparison({
    values,
    frequencies,
    sampleUnit = 'samples',
    formatX,
    domain,
    bins,
    label,
    reference,
    cdf,
    estimateDensity,
    cutoffs,
    discrete,
    compact = false,
}: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [lo, hi] = domain;
    const step = (hi - lo) / bins;
    const heights = Array<number>(bins).fill(0);
    let outside = 0;
    const total = frequencies ? frequencies.reduce((a, b) => a + b, 0) : values.length;
    for (let i = 0; i < values.length; i++) {
        const value = values[i];
        const frequency = frequencies?.[i] ?? 1;
        const index = Math.floor((value - lo) / step);
        if (index >= 0 && index < bins) heights[index] += (100 * frequency) / total;
        else outside += frequency;
    }
    // Compare bar heights with the reference probability over a bin of the same width.
    const centers = useMemo(() => grid(lo, hi, 241), [lo, hi]);
    const visible = width > 0;
    const empirical = useMemo(() => {
        if (!visible || !estimateDensity || !values.some((value) => value !== values[0])) return;
        // Convert density per unit on the x-axis to the histogram's percent per bin.
        return estimateDensity(values, centers).map((density) => 100 * step * density);
    }, [visible, estimateDensity, values, centers, step]);
    const limits = cdf(centers.flatMap((x) => [x - step / 2, x + step / 2]));
    const expected = centers.map((_, i) => 100 * (limits[2 * i + 1] - limits[2 * i]));
    const peak = Math.max(...heights, ...expected, ...(empirical ?? []));
    const top = Math.min(100, Math.ceil(peak / (peak > 20 ? 10 : 2)) * (peak > 20 ? 10 : 2));
    const height = compact ? 184 : 244;
    const f = frame(width, height, domain, [0, top], { left: 49, right: 19, top: cutoffs ? 26 : 10 });
    const barWidth = (f.right - f.left) / bins;
    const markings = ticks(lo, hi, width < 420 ? 4 : 7).filter((x) => !discrete || Number.isInteger(x));
    const lines = [top / 4, top / 2, (3 * top) / 4, top];
    const count = total.toLocaleString('en-US');
    return (
        <div className="min-w-0">
            {!compact && (
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-2">
                    <span className="flex items-center gap-2">
                        <span
                            className={empirical ? 'size-3 rounded-sm bg-series-1/30' : 'size-3 rounded-sm bg-series-1'}
                        />
                        {count} {sampleUnit}
                    </span>
                    {empirical && (
                        <span className="flex items-center gap-2">
                            <span className="w-6 border-t-[3px] border-series-1" />
                            Estimated density
                        </span>
                    )}
                    <span className="flex items-center gap-2">
                        <span
                            className={
                                empirical
                                    ? 'w-6 border-t-[3px] border-dashed border-series-2'
                                    : 'w-5 border-t-[3px] border-series-2'
                            }
                        />
                        {reference}
                    </span>
                </div>
            )}
            <div
                ref={ref}
                className={
                    compact
                        ? 'relative motion-safe:[&_rect]:transition-[height,y] motion-safe:[&_rect]:duration-300 motion-safe:[&_path.stroke-series-2]:transition-[d] motion-safe:[&_path.stroke-series-2]:duration-300'
                        : 'relative mt-2'
                }
                style={{ height }}
            >
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0"
                    role="img"
                    aria-label={label + ' for ' + count + ' ' + sampleUnit + ' compared with ' + reference}
                    aria-description={
                        empirical
                            ? 'The solid line estimates the density of the simulated values. The dashed line shows the reference distribution.'
                            : undefined
                    }
                >
                    <Axes
                        frame={f}
                        xTicks={markings}
                        yTicks={[0, ...lines]}
                        rules={lines}
                        xLabel={label}
                        yLabel=""
                        formatX={formatX}
                        formatY={(y) => y + '%'}
                    />
                    {heights.map((h, i) => (
                        <rect
                            key={i}
                            x={f.left + i * barWidth + 0.5}
                            width={Math.max(1, barWidth - 1)}
                            y={f.y(h)}
                            height={f.bottom - f.y(h)}
                            className={empirical ? 'fill-series-1/30' : 'fill-series-1/80'}
                        />
                    ))}
                    {empirical && (
                        <Curve points={centers.map((x, i) => [f.x(x), f.y(empirical[i])])} stroke="series-1" />
                    )}
                    <Curve
                        points={centers.map((x, i) => [f.x(x), f.y(expected[i])])}
                        stroke="series-2"
                        dashed={!!empirical}
                    />
                    {cutoffs &&
                        [-cutoffs, cutoffs].map((x) => (
                            <g key={x}>
                                <line
                                    x1={f.x(x)}
                                    x2={f.x(x)}
                                    y1={f.top - 3}
                                    y2={f.bottom}
                                    className="stroke-ink"
                                    strokeDasharray="4 4"
                                    strokeWidth={1.5}
                                />
                                <text
                                    x={f.x(x)}
                                    y={14}
                                    textAnchor="middle"
                                    className="fill-ink font-mono text-xs font-semibold"
                                >
                                    {x < 0 ? '−' : '+'}
                                    {+Math.abs(x).toFixed(3)}
                                </text>
                            </g>
                        ))}
                </svg>
            </div>
            {(outside > 0 || (compact && lo < 0)) && (
                <div className="text-center text-xs text-ink-2">
                    Outside the plotted range · {percent(outside / total)}
                </div>
            )}
        </div>
    );
}
