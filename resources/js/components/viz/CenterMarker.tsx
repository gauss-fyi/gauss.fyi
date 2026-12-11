import type { KeyboardEvent, PointerEvent } from 'react';

import type { LineScale } from './CritterLine';
import { Sketch, sketch } from './rough';

interface Props {
    scale: LineScale;
    value: number;
    // Shown at the top of the line, such as "mean 170.2 cm".
    label: string;
    // Draws a small triangle under the number line, as if the line rested on it.
    fulcrum?: boolean;
    // Drawn gray with a padlock beside its label, for a center held in place.
    fixed?: boolean;
}

// Roughly how wide a character of the 13px semibold label is.
const LABEL_CHAR = 7;

// A dashed line marking a center on a CritterLine, drawn with its `over` prop.
export function CenterMarker({ scale, value, label, fulcrum = false, fixed = false }: Props) {
    const x = scale.x(value);
    const anchor = x < scale.left + 60 ? 'start' : x > scale.right - 60 ? 'end' : 'middle';
    const tone = fixed ? 'ink-3' : 'series-3';
    // A fixed label makes room for the padlock on its left.
    const width = label.length * LABEL_CHAR;
    const textX = fixed && anchor === 'start' ? x + 14 : fixed && anchor === 'middle' ? x + 7 : x;
    const textStart = anchor === 'start' ? textX : anchor === 'end' ? textX - width : textX - width / 2;
    const lock = textStart - 9;

    return (
        <g aria-hidden="true" className="pointer-events-none">
            <Sketch
                drawable={sketch.line(x, scale.top + 6, x, scale.baseline, {
                    strokeWidth: 2.2,
                    roughness: 0.4,
                    disableMultiStroke: true,
                })}
                stroke={tone}
                dashed
            />
            <text
                x={textX}
                y={scale.top}
                textAnchor={anchor}
                className={`${fixed ? 'fill-ink-3' : 'fill-series-3'} text-[13px] font-semibold`}
            >
                {label}
            </text>
            {fixed && (
                <>
                    <Sketch
                        drawable={sketch.curve(
                            [
                                [lock - 2.8, scale.top - 7],
                                [lock - 2.8, scale.top - 10.5],
                                [lock, scale.top - 13],
                                [lock + 2.8, scale.top - 10.5],
                                [lock + 2.8, scale.top - 7],
                            ],
                            { strokeWidth: 1.5, roughness: 0.2 },
                        )}
                        stroke="ink-3"
                    />
                    <Sketch
                        drawable={sketch.rectangle(lock - 4.5, scale.top - 7, 9, 7.5, {
                            fill: 'fill',
                            fillStyle: 'solid',
                            strokeWidth: 1.2,
                            roughness: 0.2,
                        })}
                        stroke="ink-3"
                        fill="ink-3"
                    />
                </>
            )}
            {fulcrum && (
                <Sketch
                    drawable={sketch.polygon(
                        [
                            [x, scale.baseline + 1],
                            [x - 7, scale.baseline + 11],
                            [x + 7, scale.baseline + 11],
                        ],
                        { fill: 'fill', fillStyle: 'solid', strokeWidth: 1.2, roughness: 0.4 },
                    )}
                    stroke="series-3"
                    fill="series-3"
                />
            )}
        </g>
    );
}

interface DraggableProps extends Props {
    domain: [number, number];
    // The size of one arrow-key step.
    step: number;
    onChange: (value: number) => void;
    // Double-clicking, or Enter, fixes a free center or frees a fixed one.
    onToggle: () => void;
    // Read by screen readers, such as "Mean".
    name: string;
}

// A center that is either free, following its data, or fixed, when it can be
// dragged along the line or moved with the arrow keys.
export function DraggableCenter({ domain, step, onChange, onToggle, name, ...marker }: DraggableProps) {
    const { scale, value, label, fixed = false } = marker;
    const [lo, hi] = domain;
    const x = scale.x(value);
    const valueAt = (event: PointerEvent<SVGGElement>) => {
        const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
        const fraction = (event.clientX - bounds.left - scale.left) / (scale.right - scale.left);

        return lo + fraction * (hi - lo);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onToggle();
            return;
        }
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
        if (!fixed || !(event.key in moves)) return;
        event.preventDefault();
        onChange(value + moves[event.key] * step);
    };

    return (
        <g
            role={fixed ? 'slider' : 'button'}
            tabIndex={0}
            aria-label={fixed ? `${name}, fixed` : `${name}, free`}
            aria-valuemin={fixed ? lo : undefined}
            aria-valuemax={fixed ? hi : undefined}
            aria-valuenow={fixed ? value : undefined}
            aria-valuetext={fixed ? label : undefined}
            className={`touch-none outline-none [&:focus-visible>rect]:stroke-focus ${fixed ? 'cursor-ew-resize' : 'cursor-pointer'}`}
            onPointerDown={fixed ? (event) => event.currentTarget.setPointerCapture(event.pointerId) : undefined}
            onPointerMove={(event) => {
                if (fixed && event.currentTarget.hasPointerCapture(event.pointerId)) onChange(valueAt(event));
            }}
            onDoubleClick={onToggle}
            onKeyDown={onKeyDown}
        >
            <CenterMarker {...marker} />
            {/* A wide, invisible strip along the line and its label, so it is easy to grab. */}
            <rect
                x={x - 9}
                y={scale.top - 16}
                width={18}
                height={scale.baseline - scale.top + 16}
                rx={6}
                className="fill-transparent stroke-transparent stroke-2"
            />
        </g>
    );
}
