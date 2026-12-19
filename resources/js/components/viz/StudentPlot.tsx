import { area, line } from 'd3-shape';
import { useId, useMemo } from 'react';
import { decimal, snap } from '@/lib/normalCurve';
import { DistKind, type Stats } from '@/lib/stats';
import { POINT } from '@/lib/studentT';
import { Axes, Dot, Track, frame, grid, stepValue } from './chart';
import { useWidth } from './useWidth';

export function compareHeights(stats: Stats, df: number, x: number) {
    const points = Float64Array.of(0, x);
    const [normalPeak, normal] = stats.pdf_grid(DistKind.Normal, Float64Array.of(0, 1), points);
    const [tPeak, t] = stats.pdf_grid(DistKind.StudentT, Float64Array.of(df), points);
    return { normalPeak, tPeak, normal, t };
}

export function tailAreas(stats: Stats, df: number, x: number) {
    const points = Float64Array.of(-Math.abs(x));
    return [2 * stats.normal_cdf_grid(points)[0], 2 * stats.t_cdf_grid(df, points)[0]];
}

export function cutoffs(stats: Stats, df: number) {
    const ps = Float64Array.of(0.975);
    return [
        stats.quantile_grid(DistKind.Normal, Float64Array.of(0, 1), ps)[0],
        stats.quantile_grid(DistKind.StudentT, Float64Array.of(df), ps)[0],
    ];
}

interface Props {
    stats: Stats;
    df: number;
    location?: number;
    unscaled?: boolean;
    point?: number;
    pick?: (x: number) => void;
    tails?: number;
    histogram?: Float64Array;
    isT?: boolean;
    scoreCutoff?: number;
    scoreExtent?: number;
}

// Use one set of axes for the two densities, including when the curves nearly coincide.
export function StudentPlot({
    stats,
    df,
    location = 0,
    unscaled = false,
    point,
    pick,
    tails,
    histogram,
    isT,
    scoreCutoff,
    scoreExtent,
}: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 460 ? 255 : 304;
    const barColors = useId();
    const edge =
        scoreExtent ?? (scoreCutoff !== undefined ? scoreCutoff * 3 : tails !== undefined && tails > 5 ? 14 : 5);
    const data = useMemo(() => {
        const xs = grid(-edge, edge, 401);
        if (tails !== undefined) xs.push(-tails, tails);
        if (point !== undefined) xs.push(point);
        xs.sort((a, b) => a - b);
        const shifted = Float64Array.from(xs, (v) => v - location);
        const normal = stats.pdf_grid(DistKind.Normal, Float64Array.of(0, 1), shifted);
        const student = stats.pdf_grid(DistKind.StudentT, Float64Array.of(df), shifted);
        if (unscaled) {
            const { normalPeak, tPeak } = compareHeights(stats, df, 0);
            for (let i = 0; i < xs.length; i++) {
                normal[i] /= normalPeak;
                student[i] /= tPeak;
            }
        }
        return { xs, normal, student };
    }, [stats, df, location, unscaled, point, tails, edge]);
    const focused = scoreCutoff !== undefined && histogram !== undefined;
    const bins = new Float64Array(focused ? 72 : 40);
    const binWidth = (2 * edge) / bins.length;
    if (histogram) {
        for (const value of histogram) {
            const index = Math.floor((value + edge) / binWidth);
            if (index >= 0 && index < bins.length) bins[index] += 1 / (histogram.length * binWidth);
        }
    }
    const top = unscaled ? 1 : focused ? Math.max(0.5, ...bins) : histogram ? Math.max(0.6, ...bins) : 0.4;
    const f = frame(width, height, [-edge, edge], [0, top], { left: 52, top: 18 });
    const points = (ys: Float64Array) => data.xs.map((v, i): [number, number] => [f.x(v), f.y(ys[i])]);
    const fill = area<[number, number]>()
        .x((p) => p[0])
        .y0(f.bottom)
        .y1((p) => p[1]);
    const index = point === undefined ? -1 : data.xs.indexOf(point);
    const label = focused
        ? `${isT ? 't' : 'z'} histogram with ${isT ? 'Student’s t' : 'standard normal'} density. Red bars are outside ±${+scoreCutoff.toFixed(3)}.`
        : `Normal and t curves with ${df} degrees of freedom` +
          (point !== undefined
              ? `. At ${point}, normal height ${decimal(data.normal[index])}, t height ${decimal(data.student[index])}`
              : '');
    return (
        <figure className="flex min-w-0 flex-col gap-2">
            {!focused && (
                <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-xs text-ink-2">
                    <span className="flex items-center gap-2">
                        <span className="w-7 border-t-[3px] border-dashed border-series-1" />
                        Normal
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="w-7 border-t-[3px] border-series-2" />t (df = {df})
                    </span>
                </div>
            )}
            <div ref={ref} style={{ height }} className="relative select-none">
                <svg width={width} height={height} role="img" aria-label={label} className="absolute inset-0">
                    <Axes
                        frame={f}
                        xTicks={edge === 14 ? [-12, -6, 0, 6, 12] : width < 430 ? [-4, -2, 0, 2, 4] : grid(-5, 5, 11)}
                        yTicks={grid(0, top, focused ? 6 : 5)}
                        formatY={(v) => String(+v.toFixed(2))}
                        xLabel={focused ? (isT ? 't' : 'z') : histogram ? 'standard errors' : 'x'}
                        yLabel={unscaled ? 'relative height' : 'density'}
                        rules={focused ? [0.2, 0.4] : [top / 2, top]}
                    />
                    {focused && (
                        <defs>
                            {/* Split a bar at the cutoff even when the two plots share a bin grid. */}
                            <linearGradient
                                id={barColors}
                                gradientUnits="userSpaceOnUse"
                                x1={f.x(-scoreCutoff)}
                                x2={f.x(scoreCutoff)}
                            >
                                <stop offset="0" stopColor="var(--color-red)" />
                                <stop offset="0" stopColor="var(--color-series-1)" stopOpacity={0.7} />
                                <stop offset="1" stopColor="var(--color-series-1)" stopOpacity={0.7} />
                                <stop offset="1" stopColor="var(--color-red)" />
                            </linearGradient>
                        </defs>
                    )}
                    {histogram &&
                        Array.from(bins, (v, i) => (
                            <rect
                                key={i}
                                x={f.x(-edge + binWidth * i)}
                                y={f.y(v)}
                                width={Math.max(1, (f.right - f.left) / bins.length - 1)}
                                height={f.bottom - f.y(v)}
                                fill={focused ? 'url(#' + barColors + ')' : undefined}
                                className={focused ? undefined : isT ? 'fill-series-2/35' : 'fill-series-1/35'}
                            />
                        ))}
                    {[data.student, data.normal].map((ys, i) => {
                        if (focused && (i === 0) !== isT) return null;
                        const path = points(ys);
                        return (
                            <g key={i}>
                                {tails !== undefined &&
                                    [-1, 1].map((side) => (
                                        <path
                                            key={side}
                                            d={fill(path.filter((_, j) => data.xs[j] * side >= tails)) ?? ''}
                                            className={i ? 'fill-series-1/30' : 'fill-series-2/30'}
                                        />
                                    ))}
                                <path
                                    d={line()(path)!}
                                    strokeWidth={i ? 2.5 : 3}
                                    strokeDasharray={i && !focused ? '7 5' : undefined}
                                    className={
                                        i && !focused ? 'fill-none stroke-series-1' : 'fill-none stroke-series-2'
                                    }
                                />
                            </g>
                        );
                    })}
                    {tails !== undefined &&
                        [-tails, tails].map((x, i) => (
                            <g key={i}>
                                <line
                                    x1={f.x(x)}
                                    x2={f.x(x)}
                                    y1={f.top}
                                    y2={f.bottom}
                                    className="stroke-ink-3"
                                    strokeDasharray="3 4"
                                />
                                {tails >= 1 && (
                                    <text
                                        x={f.x(x)}
                                        y={f.top - 5}
                                        textAnchor={x > edge * 0.8 ? 'end' : x < -edge * 0.8 ? 'start' : 'middle'}
                                        className="fill-ink font-mono text-[11px]"
                                    >
                                        {+x.toFixed(2)}
                                    </text>
                                )}
                            </g>
                        ))}
                    {focused &&
                        [-scoreCutoff, scoreCutoff].map((cut) => (
                            <line
                                key={cut}
                                x1={f.x(cut)}
                                x2={f.x(cut)}
                                y1={f.top}
                                y2={f.bottom}
                                className="stroke-ink"
                                strokeDasharray="3 4"
                            />
                        ))}
                    {point !== undefined && (
                        <g>
                            <line
                                x1={f.x(point)}
                                x2={f.x(point)}
                                y1={f.bottom}
                                y2={f.y(Math.max(data.normal[index], data.student[index]))}
                                className="stroke-ink"
                                strokeWidth={2}
                            />
                            <Dot x={f.x(point)} y={f.y(data.student[index])} size={14} />
                            <Dot x={f.x(point)} y={f.y(data.normal[index])} color="series-1" size={8} />
                        </g>
                    )}
                </svg>
                {pick && point !== undefined && (
                    <Track
                        label="Compare heights at x"
                        hint="Move the point with the arrow keys."
                        min={POINT.min}
                        max={POINT.max}
                        value={point}
                        valueText={label}
                        style={{ left: f.left, width: f.right - f.left, top: 4, height: f.bottom + 4 }}
                        onDrag={(fraction) => pick(snap((2 * fraction - 1) * edge, POINT))}
                        onKey={(key) => pick(stepValue(point, key, POINT))}
                    />
                )}
            </div>
        </figure>
    );
}
