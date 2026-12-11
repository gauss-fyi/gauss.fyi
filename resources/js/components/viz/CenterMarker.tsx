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
}

// A dashed line marking a center on a CritterLine, drawn with its `over` prop.
export function CenterMarker({ scale, value, label, fulcrum = false }: Props) {
    const x = scale.x(value);
    const anchor = x < scale.left + 60 ? 'start' : x > scale.right - 60 ? 'end' : 'middle';

    return (
        <g aria-hidden="true" className="pointer-events-none">
            <Sketch
                drawable={sketch.line(x, scale.top + 6, x, scale.baseline, {
                    strokeWidth: 2.2,
                    roughness: 0.4,
                    disableMultiStroke: true,
                })}
                stroke="series-3"
                dashed
            />
            <text x={x} y={scale.top} textAnchor={anchor} className="fill-series-3 text-[13px] font-semibold">
                {label}
            </text>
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
    // Read by screen readers, such as "Mean".
    name: string;
}

// A CenterMarker that can be dragged along the line or moved with the arrow keys.
export function DraggableCenter({ domain, step, onChange, name, ...marker }: DraggableProps) {
    const { scale, value, label } = marker;
    const [lo, hi] = domain;
    const x = scale.x(value);
    const valueAt = (event: PointerEvent<SVGGElement>) => {
        const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
        const fraction = (event.clientX - bounds.left - scale.left) / (scale.right - scale.left);

        return lo + fraction * (hi - lo);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
        if (!(event.key in moves)) return;
        event.preventDefault();
        onChange(value + moves[event.key] * step);
    };

    return (
        <g
            role="slider"
            tabIndex={0}
            aria-label={name}
            aria-valuemin={lo}
            aria-valuemax={hi}
            aria-valuenow={value}
            aria-valuetext={label}
            className="cursor-ew-resize touch-none outline-none [&:focus-visible>rect]:stroke-focus"
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) onChange(valueAt(event));
            }}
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
