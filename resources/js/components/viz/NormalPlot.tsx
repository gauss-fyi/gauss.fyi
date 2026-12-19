import { scaleLinear } from 'd3-scale';
import { area, line } from 'd3-shape';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { BELL_Z, MEAN, SD, X, Z, bellHeight, decimal, normalExponent, sdFromPeak, snap } from '@/lib/normalCurve';
import { DistKind, type Stats } from '@/lib/stats';
import { Axes, Dot, type Frame, Segment, Track, TRACK_KEYS, frame, grid, stepValue } from './chart';
import { useWidth } from './useWidth';

interface Props {
    stats: Stats;
    mean: number;
    sd: number;
    factor?: number;
    studentDf?: number;
    range?: typeof X;
    reference?: { mean: number; sd: number };
    observations?: number[];
    onPick?: (x: number) => void;
    onMove?: (change: { mean: number } | { sd: number }) => void;
    interval?: [number, number];
    onInterval?: (lower: number, upper: number) => void;
    shade?: boolean;
    drawInterval?: boolean;
    xLabel?: string;
}

export function heights(stats: Stats, mean: number, sd: number, points: number[]) {
    return stats.pdf_grid(DistKind.Normal, Float64Array.of(mean, sd), Float64Array.from(points));
}

type ZPoint = { z: number; onChange: (z: number) => void };

export function NormalHeights(props: { stats: Stats } | ZPoint) {
    const unscaled = 'z' in props;
    const stats = unscaled ? null : props.stats;
    const [ref, width] = useWidth<HTMLDivElement>();
    const [active, setActive] = useState<number | null>(null);
    const narrow = width < 410;
    const height = narrow ? 260 : 320;
    const limit = unscaled ? BELL_Z.max : 3;
    const center = limit * 10;
    const xs = useMemo(() => Array.from({ length: 2 * center + 1 }, (_, i) => (i - center) / 10), [center]);
    const wholeNumbers = grid(-limit, limit, 2 * limit + 1);
    const ticks = unscaled ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.1, 0.2, 0.3, 0.4];
    const f = frame(width, height, [-limit, limit], [0, unscaled ? 1 : 0.4], {
        left: 49,
        right: 25,
        top: unscaled ? 14 : 32,
    });
    const ys = useMemo(() => (stats ? heights(stats, 0, 1, xs) : xs.map(bellHeight)), [stats, xs]);
    const points = xs.map((x, i): [number, number] => [f.x(x), f.y(ys[i])]);
    const indexAt = (fraction: number) => Math.round(fraction * (points.length - 1));
    const index = unscaled ? center + Math.round(props.z * 10) : (active ?? center);
    const select = (i: number) => {
        if (!unscaled) return setActive(i);
        setActive(null);
        props.onChange(xs[i]);
    };
    const describe = (i: number) =>
        unscaled ? `z = ${xs[i]}, height = ${decimal(ys[i])}` : `f(${xs[i]}) = ${decimal(ys[i])}`;
    const middle = f.x(0);
    const [px, py] = points[active ?? index];
    const [zx, zy] = points[index];
    return (
        <div
            ref={ref}
            className="relative"
            onPointerMove={(event) => {
                if (event.pointerType === 'touch' || event.buttons) return;
                const box = event.currentTarget.getBoundingClientRect();
                const fraction = (event.clientX - box.left - f.left) / (f.right - f.left);
                const y = event.clientY - box.top;
                if (event.clientX - box.left < f.left - 6 || event.clientX - box.left > f.right + 6 || y > f.bottom + 8)
                    setActive(null);
                else setActive(indexAt(Math.max(0, Math.min(1, fraction))));
            }}
            onPointerLeave={(event) => {
                if (event.pointerType !== 'touch') setActive(null);
            }}
            onFocus={unscaled ? undefined : () => setActive((current) => current ?? center)}
            onBlur={() => setActive(null)}
        >
            <svg
                width={width}
                height={height}
                role="img"
                aria-label={
                    unscaled
                        ? 'Unscaled bell curve at 81 points from −4 to 4. It peaks at 1 when z is zero.'
                        : 'Standard normal density at 61 points from −3 to 3. The height rises from 0.0044 to 0.3989 at zero, then falls symmetrically.'
                }
            >
                {wholeNumbers.map((x) => (
                    <line key={x} x1={f.x(x)} x2={f.x(x)} y1={f.top} y2={f.bottom} className="stroke-rule" />
                ))}
                <Axes
                    frame={f}
                    xTicks={wholeNumbers}
                    yTicks={ticks}
                    rules={ticks.slice(1)}
                    xLabel={unscaled ? 'z' : 'x'}
                    yLabel={unscaled ? 'Height' : 'Density'}
                />
                <path d={line()(points)!} className="fill-none stroke-series-1/60" strokeWidth={1.5} />
                {points.map(([x, y], i) => {
                    const annotated = !unscaled && Number.isInteger(xs[i]);
                    const selected = !unscaled && active === i;
                    return (
                        <circle
                            key={i}
                            cx={x}
                            cy={y}
                            r={active === i ? 5 : annotated ? 4 : Math.min(3.4, (f.right - f.left) / (2.5 * xs.length))}
                            className={selected ? 'fill-series-2 stroke-ink' : 'fill-series-1'}
                        />
                    );
                })}
                {unscaled && (
                    <>
                        <Segment from={[zx, f.bottom]} to={[zx, zy]} stroke="series-2" />
                        <Dot x={zx} y={zy} />
                    </>
                )}
                {!unscaled &&
                    wholeNumbers.map((x) => {
                        const i = center + x * 10;
                        const [cx, cy] = points[i];
                        const distance = Math.abs(x);
                        // Stagger the two tail labels when their points are less than a label width apart.
                        const offset = narrow ? [0, 27, 3, -21] : [0, 27, 27, -25];
                        const lift = narrow ? [12, 12, 49, 43] : [12, 12, 12, 23];
                        return (
                            <text
                                key={x}
                                x={cx + Math.sign(x) * offset[distance]}
                                y={cy - lift[distance]}
                                textAnchor="middle"
                                className="fill-ink stroke-card font-mono text-[10px] font-semibold sm:text-xs"
                                strokeWidth={4}
                                paintOrder="stroke"
                            >
                                {decimal(ys[i])}
                            </text>
                        );
                    })}
            </svg>
            <Track
                label={unscaled ? 'Inspect unscaled heights' : 'Inspect standard normal heights'}
                hint="Use the arrow keys to move by 0.1."
                min={-limit}
                max={limit}
                value={xs[index]}
                valueText={describe(index)}
                style={{
                    left: f.left,
                    width: f.right - f.left,
                    top: 0,
                    height: f.bottom + 8,
                    cursor: unscaled ? 'ew-resize' : 'crosshair',
                }}
                onDrag={(fraction) => select(indexAt(fraction))}
                onKey={(key) => select(stepValue(index, key, { min: 0, max: xs.length - 1, step: 1 }))}
            />
            {active !== null && (
                <div
                    className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-ink bg-card px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-ink"
                    style={{
                        left: narrow ? middle : px + Math.sign(middle - px) * Math.min(76, Math.abs(middle - px)),
                        top: py > f.bottom - 46 ? f.bottom - 86 : py + 14,
                    }}
                >
                    {describe(active)}
                </div>
            )}
        </div>
    );
}

function density(stats: Stats, f: Frame, range: typeof X, mean: number, sd: number, factor = 1, studentDf?: number) {
    // Resolve narrow curves even when the x limits are wide. Include all 0.05-step interval endpoints.
    const xs = Float64Array.from(grid(range.min, range.max, Math.round((range.max - range.min) * 100) + 1));
    const ys = studentDf
        ? stats.pdf_grid(DistKind.StudentT, [studentDf], xs)
        : stats.pdf_grid(DistKind.Normal, Float64Array.of(mean, sd), xs);
    return Array.from(xs, (x, i): [number, number] => [f.x(x), f.y(ys[i] * factor)]);
}

// Give handles without a separate range input their own keyboard controls.
function Handle({
    f,
    x,
    y,
    onMove,
    range,
    blue = false,
    keyboard,
}: {
    f: Frame;
    x: number;
    y: number;
    onMove: (x: number) => void;
    range: typeof X;
    blue?: boolean;
    keyboard?: { label: string; min: number; max: number };
}) {
    // Changing σ refits the axes. Measure the drag against the scale it started with.
    const start = useRef<{ left: number; value: number; scale: number } | null>(null);
    const drag = (event: PointerEvent<SVGCircleElement>) => {
        const origin = start.current;
        if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        onMove(origin.value + (event.clientX - origin.left) / origin.scale);
    };
    return (
        <g visibility={x < range.min || x > range.max ? 'hidden' : undefined}>
            <Dot x={f.x(x)} y={f.y(y)} color={blue ? 'series-1' : 'series-2'} />
            <circle
                cx={f.x(x)}
                cy={f.y(y)}
                r={18}
                fill="transparent"
                className="cursor-ew-resize touch-pan-y focus-visible:stroke-ink"
                role={keyboard ? 'slider' : undefined}
                tabIndex={keyboard ? 0 : undefined}
                aria-label={keyboard?.label}
                aria-valuemin={keyboard?.min}
                aria-valuemax={keyboard?.max}
                aria-valuenow={keyboard ? x : undefined}
                onKeyDown={(event) => {
                    const key = TRACK_KEYS[event.key];
                    if (!keyboard || !key) return;
                    event.preventDefault();
                    onMove(stepValue(x, key, { ...keyboard, step: range.step }));
                }}
                onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0) return;
                    start.current = { left: event.clientX, value: x, scale: f.x(1) - f.x(0) };
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onLostPointerCapture={() => (start.current = null)}
                onPointerMove={drag}
            />
        </g>
    );
}

// An HTML hit target lets touch-action block scrolling just on the peak.
// Mobile browsers can cancel vertical drags on an SVG circle even with pointer capture.
function PeakHandle({
    f,
    mean,
    peak,
    onMove,
}: {
    f: Frame;
    mean: number;
    peak: number;
    onMove: NonNullable<Props['onMove']>;
}) {
    const start = useRef<{
        left: number;
        top: number;
        mean: number;
        y: number;
        scale: number;
        axis?: 'x' | 'y';
    } | null>(null);
    const drag = (event: PointerEvent<HTMLDivElement>) => {
        const origin = start.current;
        if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const dx = event.clientX - origin.left;
        const dy = event.clientY - origin.top;
        // Lock the first deliberate direction so a wobble doesn't change both parameters.
        if (!origin.axis) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 4) return;
            origin.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
        }
        if (origin.axis === 'x') {
            onMove({ mean: snap(origin.mean + dx / origin.scale, MEAN) });
        } else {
            const fraction = (f.bottom - origin.y - dy) / (f.bottom - f.top);
            onMove({ sd: sdFromPeak(fraction) });
        }
    };
    return (
        <div
            aria-hidden="true"
            className="absolute size-11 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none rounded-full"
            style={{ left: f.x(mean), top: f.y(peak) }}
            onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                start.current = { left: event.clientX, top: event.clientY, mean, y: f.y(peak), scale: f.x(1) - f.x(0) };
                event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onLostPointerCapture={() => (start.current = null)}
            onPointerMove={drag}
        />
    );
}

export function NormalPlot({
    stats,
    mean,
    sd,
    factor = 1,
    studentDf,
    range = X,
    reference,
    observations = [],
    onPick,
    onMove,
    interval,
    onInterval,
    shade,
    drawInterval,
    xLabel = 'x',
}: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 460 ? 258 : 298;
    const peak = studentDf
        ? stats.pdf_grid(DistKind.StudentT, [studentDf], [0])[0]
        : factor / (sd * Math.sqrt(2 * Math.PI));
    const referencePeak = reference ? 1 / (reference.sd * Math.sqrt(2 * Math.PI)) : 0;
    const top = studentDf ? 0.42 : shade ? Math.max(1, peak, referencePeak) : peak + 1 / Math.sqrt(2 * Math.PI);
    const domain: [number, number] = [range.min, range.max];
    const f = frame(width, height, domain, [0, top], { top: 30, left: 52, right: 20 });
    const points = density(stats, f, range, mean, sd, factor, studentDf);
    const xTicks = scaleLinear()
        .domain(domain)
        .ticks(width < 400 ? 4 : 7);
    const yTicks = scaleLinear().domain([0, top]).ticks(4);
    const ys =
        studentDf && interval
            ? stats.pdf_grid(DistKind.StudentT, [studentDf], interval)
            : interval || observations.length
              ? heights(stats, mean, sd, interval ?? observations)
              : [];
    const [lower, upper] = interval ?? domain;
    const start = useRef<number | null>(null);
    const position = (event: PointerEvent<SVGRectElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        return snap(range.min + ((event.clientX - box.left) / box.width) * (range.max - range.min), range);
    };
    const fill = area<[number, number]>()
        .x((p) => p[0])
        .y0(f.bottom)
        .y1((p) => p[1]);
    const labelX = observations.length === 1 ? f.x(observations[0]) : 0;
    const peakX = f.x(mean);
    const flip = labelX > (f.left + f.right) / 2;
    const selected = observations.length === 1 ? decimal(ys[0]) : '';
    return (
        <div ref={ref} style={{ height }} className="relative select-none">
            <svg
                width={width}
                height={height}
                className="absolute inset-0 max-w-full"
                role={studentDf && onInterval ? 'group' : 'img'}
                aria-label={
                    studentDf
                        ? `Student’s t distribution (df = ${studentDf}) and a dashed standard normal curve.` +
                          (interval ? ` The area from ${decimal(lower)} to ${decimal(upper)} is shaded.` : '')
                        : `Curve centered at ${mean}, standard deviation ${sd}.` +
                          (selected ? ` Height at ${observations[0]} is ${selected}.` : '')
                }
            >
                <Axes
                    frame={f}
                    xTicks={xTicks}
                    yTicks={yTicks}
                    formatY={(v) => String(+v.toFixed(2))}
                    xLabel={xLabel}
                    yLabel={shade ? 'height' : 'density'}
                    rules={yTicks.slice(1)}
                />
                {(interval || shade) && (
                    <path
                        d={fill(
                            interval
                                ? [
                                      [f.x(lower), f.y(ys[0])],
                                      ...points.filter(([x]) => x > f.x(lower) && x < f.x(upper)),
                                      [f.x(upper), f.y(ys[1])],
                                  ]
                                : points,
                        )!}
                        className="fill-series-1/20"
                    />
                )}
                {reference && (
                    <path
                        d={line()(density(stats, f, range, reference.mean, reference.sd))!}
                        className={studentDf ? 'fill-none stroke-ink-2' : 'fill-none stroke-ink-3/60'}
                        strokeDasharray="5 5"
                        strokeWidth={2}
                    />
                )}
                <Segment from={[f.x(mean), f.bottom]} to={[f.x(mean), f.y(peak)]} stroke="series-3" dashed />
                <path
                    d={line()(points)!}
                    className="fill-none stroke-series-1"
                    strokeWidth={3}
                    strokeLinejoin="round"
                />
                {onMove && (
                    <>
                        {[-1, 1].map((sign) => (
                            <Handle
                                key={sign}
                                f={f}
                                range={range}
                                x={mean + sign * sd}
                                y={peak * Math.exp(-0.5)}
                                blue
                                onMove={(v) => onMove({ sd: snap(sign * (v - mean), SD) })}
                            />
                        ))}
                        <Dot x={f.x(mean)} y={f.y(peak)} color="series-2" />
                        <text
                            x={Math.max(f.left + 19, Math.min(f.right - 19, peakX))}
                            y={f.y(peak) - 15}
                            textAnchor="middle"
                            className="fill-ink font-mono text-xs"
                        >
                            μ = {mean}
                        </text>
                    </>
                )}
                {drawInterval && onInterval && (
                    <rect
                        x={f.left}
                        y={f.top}
                        width={f.right - f.left}
                        height={f.bottom - f.top}
                        fill="transparent"
                        className="cursor-crosshair touch-pan-y"
                        onPointerDown={(event) => {
                            if (!event.isPrimary || event.button !== 0) return;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            start.current = position(event);
                        }}
                        onPointerMove={(event) => {
                            if (start.current === null || !event.currentTarget.hasPointerCapture(event.pointerId))
                                return;
                            const end = position(event);
                            onInterval(Math.min(start.current, end), Math.max(start.current, end));
                        }}
                        onLostPointerCapture={() => (start.current = null)}
                    />
                )}
                {interval &&
                    onInterval &&
                    interval.map((x, i) => {
                        const y = ys[i];
                        return (
                            <g key={i}>
                                <g pointerEvents="none">
                                    <Segment from={[f.x(x), f.bottom]} to={[f.x(x), f.y(y)]} stroke="series-2" />
                                </g>
                                <Handle
                                    f={f}
                                    range={range}
                                    x={x}
                                    y={y}
                                    keyboard={
                                        studentDf
                                            ? i === 0
                                                ? { label: 'Lower endpoint', min: range.min, max: upper }
                                                : { label: 'Upper endpoint', min: lower, max: range.max }
                                            : undefined
                                    }
                                    onMove={(v) =>
                                        i === 0
                                            ? onInterval(Math.min(upper, snap(v, range)), upper)
                                            : onInterval(lower, Math.max(lower, snap(v, range)))
                                    }
                                />
                            </g>
                        );
                    })}
                {observations.map((x, i) => (
                    <g key={x}>
                        {selected && (
                            <Segment from={[f.left, f.y(ys[i])]} to={[f.x(x), f.y(ys[i])]} dashed stroke="ink-3" />
                        )}
                        <line
                            x1={f.x(x)}
                            x2={f.x(x)}
                            y1={f.bottom}
                            y2={f.y(ys[i])}
                            className="stroke-series-2"
                            strokeWidth={2.5}
                        />
                        <Dot x={f.x(x)} y={f.y(ys[i])} size={12} />
                    </g>
                ))}
                {selected && (
                    <text
                        x={labelX + (flip ? -9 : 9)}
                        y={f.y(ys[0]) - 12}
                        textAnchor={flip ? 'end' : 'start'}
                        className="fill-ink stroke-card font-mono text-xs font-semibold"
                        strokeWidth={4}
                        paintOrder="stroke"
                    >
                        {width >= 420 ? `f(${observations[0]}) = ${selected}` : selected}
                    </text>
                )}
            </svg>
            {onMove && <PeakHandle f={f} mean={mean} peak={peak} onMove={onMove} />}
            {onPick && (
                <Track
                    label="Select x on the curve"
                    hint="Use the arrow keys to move the point."
                    min={range.min}
                    max={range.max}
                    style={{ left: f.left, width: f.right - f.left, top: 12, height: f.bottom - 2 }}
                    value={observations[0]}
                    valueText={`x = ${observations[0]}, height ${selected}`}
                    onDrag={(fraction) => onPick(snap(range.min + fraction * (range.max - range.min), range))}
                    onKey={(key) => onPick(stepValue(observations[0], key, range))}
                />
            )}
        </div>
    );
}

export function ExponentPlot({ z, onChange }: ZPoint) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = width < 410 ? 265 : 325;
    const minimum = normalExponent(Z.max);
    const f = frame(width, height, [Z.min, Z.max], [minimum - 1, 1], { top: 16 });
    const points = grid(Z.min, Z.max, 121).map((value): [number, number] => [f.x(value), f.y(normalExponent(value))]);
    const y = f.y(normalExponent(z));
    return (
        <div className="relative select-none" ref={ref} style={{ height }}>
            <svg
                className="absolute inset-0"
                role="img"
                aria-label={`At z = ${z} the result is ${decimal(normalExponent(z))}.`}
                width={width}
                height={height}
            >
                <Axes
                    frame={f}
                    xTicks={grid(Z.min, Z.max, width < 410 ? 7 : 13)}
                    yTicks={grid(minimum, 0, 7)}
                    xLabel="z"
                    yLabel="−z²/2"
                    rules={[0]}
                />
                <path d={line()(points)!} className="fill-none stroke-series-1" strokeWidth={3} />
                <Dot x={f.x(z)} y={y} />
            </svg>
            <Track
                label="Select z"
                hint="Use the arrow keys to move the point."
                min={Z.min}
                max={Z.max}
                value={z}
                valueText={String(z)}
                style={{ left: f.left, width: f.right - f.left, top: 0, height: f.bottom + 10 }}
                onDrag={(fraction) => onChange(snap(Z.min + fraction * (Z.max - Z.min), Z))}
                onKey={(key) => onChange(stepValue(z, key, Z))}
            />
        </div>
    );
}
