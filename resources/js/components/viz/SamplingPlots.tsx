import { area, line } from 'd3-shape';
import { DistKind, type Stats } from '@/lib/stats';
import { SCORE_MEAN, SCORE_SD, scoreBins } from '@/lib/studentT';
import { Axes, type Frame, frame, grid } from './chart';
import { useWidth } from './useWidth';

function Guides({ f, cutoff, labels }: { f: Frame; cutoff: number; labels: string[] }) {
    const tight = f.x(cutoff) - f.x(-cutoff) < 60;
    return [-cutoff, cutoff].map((x, i) => (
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
                {labels[i]}
            </text>
        </g>
    ));
}

interface HistogramProps {
    scores: Float64Array;
    comparison?: Float64Array;
    cutoff: number;
    n: number;
    means: boolean;
    estimated: boolean;
}

export function SampleHistogram({ scores, comparison, cutoff, n, means, estimated }: HistogramProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 460 ? 260 : 308;
    const se = SCORE_SD / Math.sqrt(n);
    const divisions = means ? Math.max(4, Math.round(cutoff * se)) : 8;
    // Keep the score axis fixed when switching SD. Leave room on the mean axis
    // for the two lines to visibly converge as the sample size increases.
    const halfBins = means
        ? Math.min(4 * divisions, Math.max(2 * divisions, Math.round((9 * divisions) / (cutoff * se))))
        : 2 * divisions;
    const { bins, width: binWidth } = scoreBins(scores, cutoff, divisions, halfBins);
    const edge = halfBins * binWidth;
    const other = comparison && scoreBins(comparison, cutoff, divisions, halfBins).bins;
    const total = scores.length;
    const proportions = Array.from(bins, (count) => (total ? count / total : 0));
    const peak = Math.max(...bins, ...(other ?? [])) / Math.max(1, total);
    const top = Math.ceil(20 * Math.max(binWidth * 0.41, peak)) / 20;
    const f = frame(width, height, [-edge, edge], [0, top], { top: 30, left: 54, right: 20 });
    const tight = f.x(cutoff) - f.x(0) < 32;
    const label = means ? 'Sample mean' : estimated ? 't-score' : 'z-score';
    const tick = (z: number) => String(+(means ? SCORE_MEAN + z * se : z).toFixed(2));
    const normal = line<number>()
        .x((z) => f.x(z))
        .y((z) => f.y((binWidth * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI)));
    return (
        <figure className="min-w-0">
            <div className="relative" ref={ref} style={{ height }}>
                <svg
                    width={width}
                    height={height}
                    role="img"
                    aria-label={
                        label +
                        ' histogram with the expected normal curve and cutoffs at ' +
                        tick(-cutoff) +
                        ' and ' +
                        tick(cutoff)
                    }
                    className="absolute inset-0"
                >
                    <Axes
                        frame={f}
                        xTicks={tight ? [-edge, 0, edge] : [-edge, -cutoff, 0, cutoff, edge]}
                        formatX={tick}
                        yTicks={grid(0, top, 6)}
                        formatY={(y) => +(100 * y).toFixed(1) + '%'}
                        xLabel={label}
                        yLabel="Samples"
                        rules={[top * 0.4, top * 0.8]}
                    />
                    {tight &&
                        [-cutoff, cutoff].map((z) => (
                            <text
                                key={z}
                                x={f.x(z)}
                                y={f.bottom + 20}
                                textAnchor={z < 0 ? 'end' : 'start'}
                                className="fill-ink-2 font-mono text-[11px]"
                            >
                                {tick(z)}
                            </text>
                        ))}
                    {proportions.map((p, i) => {
                        const x = -edge + binWidth * i;
                        const inside = i >= halfBins - divisions && i < halfBins + divisions;
                        return (
                            <rect
                                key={i}
                                x={f.x(x) + 0.5}
                                width={Math.max(0, (f.right - f.left) / bins.length - 1)}
                                y={f.y(p)}
                                height={f.bottom - f.y(p)}
                                className={inside ? 'fill-series-1/70' : 'fill-red/85'}
                            >
                                <title>{bins[i].toLocaleString('en-US')} samples</title>
                            </rect>
                        );
                    })}
                    <path
                        d={normal(grid(-edge, edge, 241)) ?? ''}
                        fill="none"
                        className="stroke-ink"
                        strokeWidth={2.25}
                    />
                    <Guides f={f} cutoff={cutoff} labels={means ? ['2.5%', '97.5%'] : ['−1.96', '+1.96']} />
                </svg>
            </div>
        </figure>
    );
}

interface CriticalProps {
    stats: Stats;
    df: number;
    normalCut: number;
    tCut: number;
    corrected: boolean;
}

export function CriticalAreas({ stats, df, normalCut, tCut, corrected }: CriticalProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 460 ? 245 : 295;
    const edge = tCut > 5 ? 15 : tCut > 4 ? 6 : 5;
    const f = frame(width, height, [-edge, edge], [0, 0.4], { top: 30, left: 44, right: 24 });
    const cutoff = corrected ? tCut : normalCut;
    const points = (lo: number, hi: number) => {
        const xs = grid(lo, hi, 241);
        const ys = stats.pdf_grid(DistKind.StudentT, Float64Array.of(df), Float64Array.from(xs));
        return xs.map((x, i): [number, number] => [f.x(x), f.y(ys[i])]);
    };
    const fill = area<[number, number]>()
        .x((p) => p[0])
        .y0(f.bottom)
        .y1((p) => p[1]);
    const limits = [-edge, -tCut, -normalCut, normalCut, tCut, edge];
    const extra = corrected ? 'fill-series-1/50' : 'fill-series-2';
    const colors = ['fill-red', extra, 'fill-series-1/50', extra, 'fill-red'];
    return (
        <div className="relative" ref={ref} style={{ height }}>
            <svg
                width={width}
                height={height}
                className="absolute inset-0"
                role="img"
                aria-label={
                    'Student’s t-distribution with ' +
                    df +
                    ' degrees of freedom and critical values of ±' +
                    cutoff.toFixed(3)
                }
            >
                <Axes
                    frame={f}
                    xTicks={grid(-edge, edge, width < 460 ? 5 : edge === 6 ? 13 : 11)}
                    yTicks={grid(0, 0.4, 5)}
                    formatY={(v) => v.toFixed(1)}
                    xLabel="t-score"
                    yLabel="Density"
                    rules={[0.2, 0.4]}
                />
                {colors.map((color, i) => (
                    <path key={i} className={color} d={fill(points(limits[i], limits[i + 1])) ?? ''} />
                ))}
                <path d={line()(points(-edge, edge)) ?? ''} className="stroke-ink" strokeWidth={2} fill="none" />
                <Guides f={f} cutoff={cutoff} labels={['−' + cutoff.toFixed(3), '+' + cutoff.toFixed(3)]} />
            </svg>
        </div>
    );
}
