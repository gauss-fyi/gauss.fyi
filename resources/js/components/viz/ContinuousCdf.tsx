import { scaleLinear } from 'd3-scale';
import { area, line } from 'd3-shape';

import { percent } from '@/lib/probability';
import { Axes, Dot, Track, frame, stepValue } from './chart';
import { useWidth } from './useWidth';

interface Point {
    x: number;
    density: number;
    cdf: number;
}

interface Props {
    // Sorted by x, with the exact cutoff included so the two curves meet their dots.
    points: Point[];
    cutoff: number;
    onChange: (cutoff: number) => void;
    step?: number;
    symbol?: string;
}

const fmt = (value: number) => String(+value.toFixed(4)).replace('-', '−');

export function ContinuousCdf({ points, cutoff, onChange, step = 0.01, symbol = 'X' }: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const selected = points.find((p) => p.x === cutoff)!;
    const min = points[0].x;
    const max = points[points.length - 1].x;
    const range: [number, number] = [min, max];
    const height = width < 440 ? 190 : 220;
    const margin = { left: 60, right: 20, top: 24, bottom: 30 };
    // A beta, gamma, or Weibull density can approach infinity at a boundary.
    // Ignore a dragged cutoff closer to that boundary than the grid spacing when scaling the axis.
    const spacing = (max - min) / (points.length - 1);
    const left = Number.isFinite(points[0].density) ? min : min + spacing;
    const right = Number.isFinite(points[points.length - 1].density) ? max : max - spacing;
    const peak = points.reduce((high, p) => (p.x >= left && p.x <= right ? Math.max(high, p.density) : high), 0);
    const top = frame(width, height, range, [0, peak * 1.07], margin);
    const bottom = frame(width, height, range, [0, 1], margin);
    const densityY = (p: Point) => top.y(Math.min(p.density, peak * 1.07));
    const density = line<Point>()
        .x((p) => top.x(p.x))
        .y(densityY);
    const shaded = area<Point>()
        .x((p) => top.x(p.x))
        .y0(top.bottom)
        .y1(densityY);
    const cdf = line<Point>()
        .x((p) => bottom.x(p.x))
        .y((p) => bottom.y(p.cdf));
    const xTicks = scaleLinear()
        .domain(range)
        .ticks(width < 440 ? 4 : 7);
    const yTicks = scaleLinear().domain([0, peak]).ticks(4);
    const x = top.x(cutoff);
    const y = bottom.y(selected.cdf);
    const flip = x > (top.left + top.right) / 2;
    const probability = percent(selected.cdf);
    const change = (fraction: number) => {
        const next = Math.round((min + fraction * (max - min)) / step) * step;
        onChange(Math.max(min, Math.min(max, +next.toFixed(6))));
    };
    return (
        <figure className="flex w-full min-w-0 flex-col gap-2">
            <div ref={ref} className="relative select-none" style={{ height: 2 * height }}>
                <svg
                    role="img"
                    aria-label={`At ${fmt(cutoff)}, the area to the left under the density curve and the height of the CDF are both ${probability}.`}
                    width={width}
                    height={2 * height}
                    className="absolute inset-0 max-w-full"
                >
                    <Axes
                        frame={top}
                        xTicks={xTicks}
                        yTicks={yTicks}
                        rules={yTicks.slice(1)}
                        xLabel=""
                        yLabel="Density"
                        formatX={fmt}
                        formatY={fmt}
                    />
                    <path d={shaded(points.filter((p) => p.x <= cutoff))!} className="fill-series-1/20" />
                    <path d={density(points)!} className="fill-none stroke-series-1" strokeWidth={3} />
                    {[points[0], points[points.length - 1]].map((p) =>
                        Number.isFinite(p.density) ? null : (
                            <path key={p.x} d={`M${top.x(p.x)},${top.top - 7} l-5,9 h10 Z`} className="fill-series-1" />
                        ),
                    )}
                    <line
                        x1={x}
                        x2={x}
                        y1={top.top}
                        y2={top.bottom}
                        className="stroke-ink"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                    />
                    <text
                        x={Math.min(top.right - 35, Math.max(top.left + 35, x))}
                        y={top.top - 11}
                        className="fill-ink font-mono text-xs font-bold"
                        textAnchor="middle"
                    >
                        {symbol.toLowerCase()} = {fmt(cutoff)}
                    </text>
                    <Dot x={x} y={densityY(selected)} />
                    <g transform={`translate(0 ${height})`}>
                        <Axes
                            frame={bottom}
                            xTicks={xTicks}
                            yTicks={[0, 0.25, 0.5, 0.75, 1]}
                            rules={[0.25, 0.5, 0.75, 1]}
                            xLabel=""
                            yLabel="CDF"
                            formatX={fmt}
                            formatY={(v) => v * 100 + '%'}
                        />
                        <path d={cdf(points)!} className="fill-none stroke-series-1" strokeWidth={3} />
                        <path
                            d={`M${bottom.left},${y} H${x} M${x},${bottom.top} V${bottom.bottom}`}
                            className="fill-none stroke-ink"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                        />
                        <Dot x={x} y={y} />
                        <text
                            x={x + (flip ? -12 : 12)}
                            y={Math.min(bottom.bottom - 7, y + (flip ? -9 : 18))}
                            textAnchor={flip ? 'end' : 'start'}
                            className="fill-ink stroke-card font-mono text-xs font-bold"
                            strokeWidth={4}
                            paintOrder="stroke"
                        >
                            {probability}
                        </text>
                    </g>
                </svg>
                <Track
                    label="Cumulative probability cutoff"
                    hint={`Use the arrow keys to move the cutoff by ${step}.`}
                    min={min}
                    max={max}
                    value={cutoff}
                    valueText={`${fmt(cutoff)}, cumulative probability ${probability}`}
                    style={{ left: top.left, width: top.right - top.left, top: 0, height: height * 2 }}
                    onDrag={change}
                    onKey={(key) => onChange(stepValue(cutoff, key, { min, max, step }))}
                />
            </div>
            <output className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-paper-2 px-3 py-3 font-mono text-base text-ink">
                P({symbol} ≤ {fmt(cutoff)})
                <strong className="text-series-1">
                    {probability.startsWith('<') || probability.startsWith('>') ? '' : '≈ '}
                    {probability}
                </strong>
            </output>
        </figure>
    );
}
