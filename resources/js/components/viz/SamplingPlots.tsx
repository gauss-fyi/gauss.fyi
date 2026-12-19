import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { area, line } from 'd3-shape';
import { DistKind, type Stats } from '@/lib/stats';
import { WHISKER_MEAN, type whiskerIntervals } from '@/lib/studentT';
import { Axes, type Frame, frame, grid } from './chart';
import { Sketch, sketch } from './rough';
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

interface SampleScoreProps {
    statistic: 'z' | 't';
    score: number;
    cutoff: number;
}

export function SampleScore({ statistic, score, cutoff }: SampleScoreProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = 184;
    const edge = 4;
    const f = frame(width, height, [-edge, edge], [0, 1], { left: 15, right: 15, top: 37, bottom: 31 });
    const density = (x: number) => f.y(Math.exp((-x * x) / 2));
    const curve = line<number>().x(f.x).y(density);
    const shade = area<number>().x(f.x).y0(f.bottom).y1(density);
    const outside = Math.abs(score) > edge;
    const x = f.x(Math.max(-edge, Math.min(edge, score)));
    const reject = Math.abs(score) > cutoff;
    const label = statistic + ' = ' + score.toFixed(3);
    return (
        <div className="relative" ref={ref} style={{ height }}>
            <svg
                width={width}
                height={height}
                role="img"
                aria-label={label + ' on the standard normal reference curve with cutoffs at ±' + cutoff}
                className="absolute inset-0"
            >
                <path className="fill-series-1/15" d={shade(grid(-cutoff, cutoff, 121)) ?? ''} />
                <path className="fill-red/75" d={shade(grid(-edge, -cutoff, 61)) ?? ''} />
                <path className="fill-red/75" d={shade(grid(cutoff, edge, 61)) ?? ''} />
                <path className="stroke-ink" strokeWidth={2} fill="none" d={curve(grid(-edge, edge, 241)) ?? ''} />
                <Sketch drawable={sketch.line(f.left, f.bottom, f.right, f.bottom, { strokeWidth: 1.5 })} />
                {[-cutoff, 0, cutoff].map((tick) => (
                    <g key={tick}>
                        <line
                            x1={f.x(tick)}
                            x2={f.x(tick)}
                            y1={tick ? f.top : f.bottom}
                            y2={f.bottom + 5}
                            className="stroke-ink"
                            strokeWidth={1.3}
                            strokeDasharray={tick ? '4 4' : undefined}
                        />
                        <text
                            x={f.x(tick)}
                            y={f.bottom + 21}
                            textAnchor="middle"
                            className="fill-ink-2 font-mono text-xs"
                        >
                            {tick > 0 ? '+' : ''}
                            {tick}
                        </text>
                    </g>
                ))}
                <g className={reject ? 'text-red' : 'text-series-1'}>
                    <text
                        x={Math.min(width - 6, Math.max(6, x))}
                        y={21}
                        textAnchor={x < 62 ? 'start' : x > width - 62 ? 'end' : 'middle'}
                        className="fill-current font-mono text-sm font-bold"
                    >
                        {label}
                    </text>
                    <line x1={x} x2={x} y1={28} y2={f.bottom} stroke="currentColor" strokeWidth={2.5} />
                    {outside ? (
                        <path
                            transform={'translate(' + x + ' ' + f.bottom + ') scale(' + Math.sign(score) + ' 1)'}
                            d="M-5,-7 L9,0 L-5,7 Z"
                            fill="currentColor"
                        />
                    ) : (
                        <circle
                            cx={x}
                            cy={density(score)}
                            r={5}
                            fill="currentColor"
                            className="stroke-card"
                            strokeWidth={1.5}
                        />
                    )}
                </g>
            </svg>
        </div>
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
