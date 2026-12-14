import { type KeyboardEvent, type PointerEvent, useState } from 'react';

import { type Critter as CritterInfo, fixed, snap } from '@/lib/spread';

import { Axes, frame } from './chart';
import { Critter } from './Critters';
import { critterKeyValue, niceTicks } from './CritterLine';
import { Sketch, sketch } from './rough';
import { SpreadBand } from './SpreadBand';
import { useWidth } from './useWidth';

interface Props {
    critter: CritterInfo;
    values: number[];
    mean: number;
    // Decimal places for the mean and the deviations.
    places: number;
    // The critter whose deviation is worked out, highlighted in the chart.
    selected: number;
    onSelect: (index: number) => void;
    // Lists the rows from the smallest value to the largest, keeping each critter's number.
    sorted?: boolean;
    // Shows each squared deviation as a bar from zero instead of the signed deviation from the mean.
    squared?: boolean;
    // Shades a band this far either side of the mean, such as one standard deviation.
    band?: { spread: number; label: string };
    // Lets each critter be dragged along its row. A double-click then selects it,
    // and with `selectedFixed` the selected critter stays where it is.
    onMove?: (index: number, value: number) => void;
    selectedFixed?: boolean;
}

// Past this many values, the labels are smaller and sit closer to their critters.
const LABELED = 25;
const TOP = 26;
const BOTTOM = 44;

// A unit squared: "kg²", "(cm/min)²".
export const squareUnit = (unit: string) => (/[/ ]/.test(unit) ? `(${unit})²` : `${unit}²`);

const signed = (value: number, places: number) => (value > 0 ? `+${fixed(value, places)}` : fixed(value, places));

// Each critter in its own row, numbered down the side, with its value along
// the same horizontal scale as the number line and a shaded bar from the mean
// to the value showing its deviation. Bars right of the mean are blue, bars
// left of it are red. With `squared`, each bar instead runs from zero to the
// squared deviation, all on one side, in gold.
export function DeviationChart(props: Props) {
    const {
        critter,
        values,
        mean,
        places,
        selected,
        onSelect,
        sorted = false,
        squared = false,
        band,
        onMove,
        selectedFixed = false,
    } = props;
    const [drag, setDrag] = useState<{ index: number; pointer: number; startX: number; value: number } | null>(null);
    const editable = onMove && !squared;
    // A band's label and arrow need room above the rows.
    const top = band && !squared ? 58 : TOP;
    const [ref, width] = useWidth<HTMLDivElement>();
    const n = values.length;
    const row = n <= 10 ? 40 : n <= 25 ? 28 : n <= 50 ? 20 : 16;
    const height = top + n * row + BOTTOM;
    const deviation = (i: number) => values[i] - mean;
    // What each bar measures, and the point it starts from.
    const measure = (i: number) => (squared ? deviation(i) ** 2 : values[i]);
    const largest = Math.max(...values.map((_, i) => deviation(i) ** 2));
    const domain: [number, number] = squared ? [0, largest > 0 ? largest * 1.08 : 1] : critter.domain;
    const f = frame(width, height, domain, [0, n], { left: 52, right: 24, top, bottom: BOTTOM });
    const anchor = squared ? f.x(0) : f.x(mean);
    const label = (i: number) => (squared ? fixed(deviation(i) ** 2, places) : signed(deviation(i), places));
    // The row each critter sits in, and the critter in each row.
    const order = Array.from({ length: n }, (_, i) => i);
    if (sorted) order.sort((a, b) => measure(a) - measure(b) || a - b);
    const rowOf = Array.from({ length: n }, () => 0);
    order.forEach((index, r) => (rowOf[index] = r));
    const rowMiddle = (r: number) => top + (r + 0.5) * row;
    const middle = (i: number) => rowMiddle(rowOf[i]);
    const barHeight = Math.max(2, Math.min(18, row * 0.45));
    const labeled = n <= LABELED;
    const icon = Math.min(0.8, row / 42);
    // Room between a value's mark and its label.
    const gap = Math.round(18 * icon) + 2;
    const idStep = n <= 25 ? 1 : n <= 50 ? 5 : 10;
    const yTicks = Array.from({ length: n }, (_, i) => i).filter((i) => (i + 1) % idStep === 0 || i === 0);
    const unit = (value: number) => `${signed(value, places)} ${critter.unit}`;
    // A label sits past the end of its bar, away from where the bar starts,
    // unless it would run into the axis or the edge; then it sits on the
    // bar's other side. `true` puts it to the right.
    const labelRight = (i: number) => {
        const end = f.x(measure(i));
        const room = gap + label(i).length * 6.7;
        const away = end >= anchor;

        return away ? end + room <= width : end - room < f.left + 4;
    };

    // Start from the original value so grabbing the bar or label never jumps to the pointer.
    const move = (event: PointerEvent<SVGGElement>) => {
        if (!drag || drag.pointer !== event.pointerId) return;
        const [lo, hi] = critter.domain;
        const delta = ((event.clientX - drag.startX) / (f.right - f.left)) * (hi - lo);
        const next = snap(critter, drag.value + delta);
        if (next !== values[drag.index]) onMove?.(drag.index, next);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        const offset = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!offset) return;
        event.preventDefault();
        onSelect(order[Math.min(n - 1, Math.max(0, rowOf[selected] + offset))]);
    };

    return (
        <div ref={ref}>
            <svg
                width={width}
                height={height}
                className={`overflow-visible select-none ${editable ? 'touch-pan-y touch-pinch-zoom' : ''}`}
                aria-hidden={!editable}
                role={editable ? 'group' : undefined}
                aria-label={editable ? 'Deviations from the sample mean' : undefined}
            >
                <Axes
                    frame={{ ...f, y: rowMiddle }}
                    xTicks={niceTicks(domain)}
                    yTicks={yTicks}
                    xLabel={
                        squared
                            ? `squared deviation (${squareUnit(critter.unit)})`
                            : `${critter.measure} (${critter.unit})`
                    }
                    yLabel={critter.one}
                    formatX={(value) => (Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4))))}
                    formatY={(r) => String(order[r] + 1)}
                />

                {band && !squared && (
                    <SpreadBand
                        scale={{
                            x: f.x,
                            baseline: f.bottom,
                            top: top - 4,
                            left: f.left,
                            right: f.right,
                        }}
                        center={mean}
                        spread={band.spread}
                        label={band.label}
                    />
                )}

                {values.map((_, i) => {
                    const end = f.x(measure(i));
                    const left = Math.min(end, anchor);
                    const wide = Math.max(1, Math.abs(end - anchor));
                    const tone = squared ? 'gold' : deviation(i) >= 0 ? 'series-1' : 'red';
                    const isSelected = i === selected;
                    const y = middle(i);
                    const locked = editable && selectedFixed && isSelected;
                    const movable = editable && !locked;

                    return (
                        <g
                            key={i}
                            role={movable ? 'slider' : locked ? 'img' : undefined}
                            tabIndex={movable ? 0 : undefined}
                            aria-label={editable ? `${critter.one} ${i + 1}${locked ? ', locked' : ''}` : undefined}
                            aria-valuemin={movable ? critter.domain[0] : undefined}
                            aria-valuemax={movable ? critter.domain[1] : undefined}
                            aria-valuenow={movable ? values[i] : undefined}
                            aria-valuetext={
                                movable
                                    ? `${fixed(values[i], critter.digits)} ${critter.unit}, deviation ${unit(deviation(i))}`
                                    : undefined
                            }
                            onKeyDown={
                                movable
                                    ? (event) => {
                                          const next = critterKeyValue(event, critter, values[i]);
                                          if (next !== undefined) onMove(i, next);
                                      }
                                    : undefined
                            }
                            onClick={editable ? undefined : () => onSelect(i)}
                            onDoubleClick={editable ? () => onSelect(i) : undefined}
                            className={
                                movable
                                    ? 'cursor-ew-resize outline-none [&:focus-visible>rect:first-child]:stroke-focus'
                                    : locked
                                      ? 'cursor-not-allowed'
                                      : 'cursor-pointer'
                            }
                            onPointerDown={
                                movable
                                    ? (event) => {
                                          if (event.button !== 0 || drag) return;
                                          event.currentTarget.setPointerCapture(event.pointerId);
                                          setDrag({
                                              index: i,
                                              pointer: event.pointerId,
                                              startX: event.clientX,
                                              value: values[i],
                                          });
                                      }
                                    : undefined
                            }
                            onPointerMove={movable ? move : undefined}
                            onLostPointerCapture={(event) => {
                                if (drag?.pointer === event.pointerId) setDrag(null);
                            }}
                        >
                            <rect
                                pointerEvents={movable ? 'none' : undefined}
                                x={f.left}
                                y={y - row / 2}
                                width={f.right - f.left}
                                height={row}
                                className={isSelected ? 'fill-paper-2' : 'fill-transparent'}
                            />
                            <rect
                                x={left}
                                y={y - barHeight / 2}
                                width={wide}
                                height={barHeight}
                                className={`fill-${tone} ${isSelected ? 'opacity-70' : 'opacity-35'}`}
                            />
                            <Sketch
                                drawable={sketch.line(anchor, y, end, y, {
                                    strokeWidth: isSelected ? 2.4 : 1.6,
                                    roughness: 0.5,
                                })}
                                stroke={tone}
                            />
                            <g
                                transform={`translate(${end} ${y + 13 * icon}) scale(${icon})`}
                                opacity={locked ? 0.55 : undefined}
                            >
                                {editable && (
                                    <rect
                                        x={-25}
                                        y={-38}
                                        width={50}
                                        height={50}
                                        rx={8}
                                        strokeDasharray={locked ? '4 3' : undefined}
                                        className={`fill-transparent stroke-2 ${locked || drag?.index === i ? 'stroke-ink-3' : 'stroke-transparent'}`}
                                    />
                                )}
                                <Critter id={critter.id} />
                            </g>
                            <text
                                x={labelRight(i) ? end + gap : end - gap}
                                y={y + 4}
                                textAnchor={labelRight(i) ? 'start' : 'end'}
                                paintOrder="stroke"
                                strokeWidth={4}
                                strokeLinejoin="round"
                                className={`stroke-card font-mono ${labeled ? 'text-[11px]' : 'text-[10px]'} ${isSelected ? 'fill-ink font-bold' : 'fill-ink-2'}`}
                            >
                                {label(i)}
                            </text>
                        </g>
                    );
                })}

                {!squared && (
                    <g className="pointer-events-none">
                        <Sketch
                            drawable={sketch.line(f.x(mean), top - 8, f.x(mean), f.bottom, {
                                strokeWidth: 2,
                                roughness: 0.4,
                                disableMultiStroke: true,
                            })}
                            stroke="series-3"
                            dashed
                        />
                        <text
                            x={f.x(mean)}
                            y={top - 12}
                            textAnchor="middle"
                            paintOrder="stroke"
                            strokeWidth={5}
                            strokeLinejoin="round"
                            className="fill-series-3 stroke-card text-[12px] font-semibold"
                        >
                            mean = {fixed(mean, places)}
                        </text>
                    </g>
                )}
            </svg>
            {!editable && (
                <div
                    role="slider"
                    tabIndex={0}
                    aria-label={`Selected ${critter.one}`}
                    aria-valuemin={1}
                    aria-valuemax={n}
                    aria-valuenow={selected + 1}
                    aria-valuetext={`${critter.one} ${selected + 1}: ${fixed(values[selected] ?? 0, critter.digits)} ${critter.unit}, ${squared ? `squared deviation ${label(selected)} ${squareUnit(critter.unit)}` : `deviation ${unit((values[selected] ?? 0) - mean)}`}`}
                    onKeyDown={onKeyDown}
                    className="sr-only focus:not-sr-only focus:block focus:text-center focus:font-mono focus:text-xs focus:text-ink-2"
                >
                    {critter.one} {selected + 1}:{' '}
                    {squared
                        ? `squared deviation ${label(selected)} ${squareUnit(critter.unit)}`
                        : `deviation ${unit((values[selected] ?? 0) - mean)}`}
                </div>
            )}
        </div>
    );
}
