import { useId, useMemo } from 'react';
import type { Alternative } from '@/lib/pValues';
import { DistKind, type Stats } from '@/lib/stats';
import { CUTOFF_DRAWS, ratioDensity, type CutoffHistogram, type SampleHistogram } from '@/lib/tPercentiles';
import { Axes, Curve, frame, grid } from './chart';
import { useWidth } from './useWidth';

export function cutoffLabel(value: number) {
    return value.toFixed(3).replace('-0.000', '0.000').replace('-', '−');
}

interface Props {
    stats: Stats;
    df: number;
}
type Plot = Props &
    (
        | { kind: 'ratio' | 'product'; data: SampleHistogram }
        | { kind: 'cutoff'; data: CutoffHistogram; side: Alternative }
    );

export function TCutoffHistogram(props: Plot) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const id = useId();
    const { stats, df, kind, data } = props;
    const { start, edge, offScale } = data;
    const narrow = width < 440;
    const height = kind === 'cutoff' ? (narrow ? 252 : 300) : 222;
    const left = kind === 'cutoff' && props.side === 'less';
    const absolute = kind === 'cutoff' && props.side === 'two-sided';
    const cutoff = kind === 'cutoff' ? props.data.cutoff : undefined;
    const bins = narrow
        ? Array.from({ length: data.bins.length / 2 }, (_, i) => data.bins[2 * i] + data.bins[2 * i + 1])
        : data.bins;
    const theory = useMemo(() => {
        const xs = grid(start, edge, 241);
        const density = kind === 'ratio' ? ratioDensity(stats, df, xs) : stats.pdf_grid(DistKind.StudentT, [df], xs);
        // The vertical axis measures percent per bin. Folding the two tails doubles the density.
        const scale = ((100 * (edge - start)) / bins.length) * (absolute ? 2 : 1);
        return { xs, ys: density.map((y) => y * scale) };
    }, [stats, kind, df, start, edge, bins.length, absolute]);
    const top = 4 * Math.ceil(Math.max((Math.max(...bins) * 100) / CUTOFF_DRAWS, ...theory.ys) / 4);
    const f = frame(width, height, [start, edge], [0, top], {
        top: cutoff === undefined ? 14 : 42,
        left: narrow ? 44 : 50,
        right: 18,
    });
    const points = theory.xs.map((x, i): [number, number] => [f.x(x), f.y(theory.ys[i])]);
    const x = f.x(cutoff ?? 0);
    const bar = (f.right - f.left) / bins.length;
    const pct = kind === 'cutoff' ? Number(((100 * props.data.outside) / CUTOFF_DRAWS).toFixed(2)) : 0;
    const percentile = Number((left ? pct : 100 - pct).toFixed(2));
    const label =
        cutoff === undefined
            ? ''
            : percentile + (percentile === 1 ? 'st' : 'th') + ' percentile ≈ ' + cutoffLabel(cutoff);
    const labelX = Math.max(88, Math.min(width - 88, x));
    const split = (x - f.left) / (f.right - f.left);
    const blue = 'var(--color-series-1)';
    const red = 'var(--color-red)';
    const axis = kind === 'ratio' ? 'σ/s' : absolute ? '|t| = |z × σ/s|' : 't = z × σ/s';
    const description = kind === 'ratio' ? 'σ/s' : absolute ? 'absolute t-statistics' : 't-statistics';
    return (
        <div className="min-w-0">
            <div className="relative select-none" ref={ref} style={{ height }}>
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0"
                    role="img"
                    aria-label={
                        'Histogram of ' +
                        description +
                        ' with its theoretical curve.' +
                        (label
                            ? ' ' + label + '. ' + pct + '% ' + (left ? 'below' : 'above') + ' the line in red.'
                            : '')
                    }
                >
                    {cutoff !== undefined && (
                        <defs>
                            <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={f.left} x2={f.right}>
                                <stop offset={split} stopColor={left ? red : blue} />
                                <stop offset={split} stopColor={left ? blue : red} />
                            </linearGradient>
                        </defs>
                    )}
                    <Axes
                        frame={f}
                        xTicks={grid(start, edge, 5)}
                        yTicks={grid(0, top, 5)}
                        rules={grid(0, top, 5).slice(1)}
                        formatX={(v) => String(+v.toFixed(2))}
                        formatY={(v) => v + '%'}
                        xLabel={axis}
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
                                fill={cutoff === undefined ? blue : 'url(#' + id + ')'}
                                opacity={0.8}
                            />
                        );
                    })}
                    <Curve points={points} stroke="ink" width={2} />
                    {cutoff !== undefined && (
                        <>
                            <text
                                x={labelX}
                                y={16}
                                textAnchor="middle"
                                className="fill-ink font-mono text-xs font-bold"
                            >
                                {label}
                            </text>
                            <path
                                d={`M${labelX},22 L${x},34 V${f.bottom}`}
                                strokeDasharray="4 4"
                                strokeWidth="1.8"
                                className="stroke-ink"
                                fill="none"
                            />
                        </>
                    )}
                </svg>
            </div>
            {cutoff !== undefined && (
                <>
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
                            Includes {offScale.toLocaleString('en-US')} {offScale === 1 ? 'value' : 'values'} beyond the
                            axis.
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
