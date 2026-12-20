import { useId } from 'react';
import type { Alternative } from '@/lib/pValues';
import { CUTOFF_DRAWS, type CutoffHistogram } from '@/lib/tPercentiles';
import { Axes, frame, grid } from './chart';
import { useWidth } from './useWidth';

export function cutoffLabel(value: number) {
    return value.toFixed(3).replace('-0.000', '0.000').replace('-', '−');
}

export function TCutoffHistogram({ data, side }: { data: CutoffHistogram; side: Alternative }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const id = useId();
    const narrow = width < 440;
    const height = narrow ? 252 : 300;
    const { start, edge, cutoff, offScale, outside } = data;
    const left = side === 'less';
    const absolute = side === 'two-sided';
    const bins = narrow
        ? Array.from({ length: data.bins.length / 2 }, (_, i) => data.bins[2 * i] + data.bins[2 * i + 1])
        : data.bins;
    const top = 4 * Math.ceil((25 * Math.max(...bins)) / CUTOFF_DRAWS);
    const f = frame(width, height, [start, edge], [0, top], { top: 42, left: narrow ? 42 : 50, right: 18 });
    const x = f.x(cutoff);
    const bar = (f.right - f.left) / bins.length;
    const pct = Number(((100 * outside) / CUTOFF_DRAWS).toFixed(2));
    const percentile = Number((left ? pct : 100 - pct).toFixed(2));
    const label = percentile + (percentile === 1 ? 'st' : 'th') + ' percentile ≈ ' + cutoffLabel(cutoff);
    const labelX = Math.max(88, Math.min(width - 88, x));
    const split = (x - f.left) / (f.right - f.left);
    const blue = 'var(--color-series-1)';
    const red = 'var(--color-red)';
    return (
        <div>
            <div className="relative select-none" ref={ref} style={{ height }}>
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0"
                    role="img"
                    aria-label={
                        'Histogram of ' +
                        (absolute ? 'absolute ' : '') +
                        't-statistics. ' +
                        label +
                        '. ' +
                        pct +
                        '% ' +
                        (left ? 'below' : 'above') +
                        ' the line in red.'
                    }
                >
                    <defs>
                        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={f.left} x2={f.right}>
                            <stop offset={split} stopColor={left ? red : blue} />
                            <stop offset={split} stopColor={left ? blue : red} />
                        </linearGradient>
                    </defs>
                    <Axes
                        frame={f}
                        xTicks={grid(start, edge, 5)}
                        yTicks={grid(0, top, 5)}
                        rules={grid(0, top, 5).slice(1)}
                        formatY={(v) => v + '%'}
                        xLabel={absolute ? '|t| = |z × σ/s|' : 't = z × σ/s'}
                        yLabel="Samples"
                    />
                    {bins.map((count, i) => {
                        const y = f.y((100 * count) / CUTOFF_DRAWS);
                        return (
                            <rect
                                key={i}
                                x={f.left + bar * i}
                                y={y}
                                width={Math.max(1, bar - 1)}
                                height={f.bottom - y}
                                fill={'url(#' + id + ')'}
                            />
                        );
                    })}
                    <text x={labelX} y={16} textAnchor="middle" className="fill-ink font-mono text-xs font-bold">
                        {label}
                    </text>
                    <path
                        d={`M${labelX},22 L${x},34 V${f.bottom}`}
                        strokeDasharray="4 4"
                        strokeWidth="1.8"
                        className="stroke-ink"
                        fill="none"
                    />
                </svg>
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-x-5 text-sm font-semibold tabular-nums">
                <span className="text-series-1">
                    {Number((100 - pct).toFixed(2))}% {left ? 'above' : 'below'}
                </span>
                <span className={left ? 'order-first text-red' : 'text-red'}>
                    {pct}% {left ? 'below' : 'above'}
                </span>
            </div>
            {offScale > 0 && (
                <div className="mt-1 text-center text-xs text-ink-2">
                    Includes {offScale.toLocaleString('en-US')} {offScale === 1 ? 'value' : 'values'} beyond the axis.
                </div>
            )}
        </div>
    );
}
