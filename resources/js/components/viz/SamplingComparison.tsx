import { ticks } from 'd3-array';
import { percent } from '@/lib/probability';
import { Axes, Curve, frame, grid } from './chart';
import { useWidth } from './useWidth';

interface Props {
    values: Float64Array;
    domain: [number, number];
    bins: number;
    label: string;
    reference: string;
    cdf: (points: number[]) => Float64Array;
    cutoffs?: number;
    discrete?: boolean;
}

export function SamplingComparison({ values, domain, bins, label, reference, cdf, cutoffs, discrete }: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [lo, hi] = domain;
    const step = (hi - lo) / bins;
    const heights = Array<number>(bins).fill(0);
    let outside = 0;
    for (const value of values) {
        const index = Math.floor((value - lo) / step);
        if (index >= 0 && index < bins) heights[index] += 100 / values.length;
        else outside++;
    }
    // Compare bar heights with the reference probability over a bin of the same width.
    const centers = grid(lo, hi, 241);
    const limits = cdf(centers.flatMap((x) => [x - step / 2, x + step / 2]));
    const expected = centers.map((_, i) => 100 * (limits[2 * i + 1] - limits[2 * i]));
    const peak = Math.max(...heights, ...expected);
    const top = Math.min(100, Math.ceil(peak / (peak > 20 ? 10 : 2)) * (peak > 20 ? 10 : 2));
    const height = 244;
    const f = frame(width, height, domain, [0, top], { left: 49, right: 19, top: cutoffs ? 26 : 10 });
    const barWidth = (f.right - f.left) / bins;
    const markings = ticks(lo, hi, width < 420 ? 4 : 7).filter((x) => !discrete || Number.isInteger(x));
    const lines = [top / 4, top / 2, (3 * top) / 4, top];
    const count = values.length.toLocaleString('en-US');
    return (
        <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-2">
                <span className="flex items-center gap-2">
                    <span className="size-3 rounded-sm bg-series-1" />
                    {count} samples
                </span>
                <span className="flex items-center gap-2">
                    <span className="w-5 border-t-[3px] border-series-2" />
                    {reference}
                </span>
            </div>
            <div ref={ref} className="relative mt-2" style={{ height }}>
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0"
                    role="img"
                    aria-label={label + ' for ' + count + ' samples compared with ' + reference}
                >
                    <Axes
                        frame={f}
                        xTicks={markings}
                        yTicks={[0, ...lines]}
                        rules={lines}
                        xLabel={label}
                        yLabel=""
                        formatY={(y) => y + '%'}
                    />
                    {heights.map((h, i) => (
                        <rect
                            key={i}
                            x={f.left + i * barWidth + 0.5}
                            width={Math.max(1, barWidth - 1)}
                            y={f.y(h)}
                            height={f.bottom - f.y(h)}
                            className="fill-series-1/80"
                        />
                    ))}
                    <Curve points={centers.map((x, i) => [f.x(x), f.y(expected[i])])} stroke="series-2" />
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
            {outside > 0 && (
                <div className="text-center text-xs text-ink-2">
                    Outside the plotted range · {percent(outside / values.length)}
                </div>
            )}
        </div>
    );
}
