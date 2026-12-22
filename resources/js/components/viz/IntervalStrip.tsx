import { useState, type Ref } from 'react';

const rowHeight = 32;
export const intervalColumns = 'grid grid-cols-[4rem_minmax(0,1fr)_6.25rem] items-center gap-x-1';

interface Props {
    label: string;
    columns?: string;
    count: number;
    span: number;
    center?: number;
    visible?: number;
    selected?: number;
    panelRef?: Ref<HTMLDivElement>;
    onScroll?: (top: number, firstNumber: number) => void;
    onHighlight?: (number: number) => void;
    rowAt: (number: number) => {
        mean: number;
        half: number;
        misses: boolean;
        decision: string;
        description: string;
        select: () => void;
        dialog?: boolean;
    };
}

// Render just the visible rows plus a small buffer, newest sample first.
export function IntervalStrip({
    label,
    count,
    span,
    columns = intervalColumns,
    center = 0,
    visible = 4,
    selected,
    panelRef,
    onScroll,
    onHighlight,
    rowAt,
}: Props) {
    const [scroll, setScroll] = useState(0);
    // Cap the scroll track below browser height limits while keeping every sample reachable.
    const stride = Math.min(rowHeight, Math.max(1, Math.floor(16_000_000 / count)));
    const first = Math.min(Math.floor(scroll / stride), Math.max(0, count - visible));
    const start = Math.max(0, first - 1);
    const end = Math.min(count, first + visible + 2);
    const rows = Array.from({ length: end - start }, (_, i) => count - start - i);
    const position = (value: number) => 50 + (50 * (value - center)) / span;
    const active = selected && rows.includes(selected) ? selected : count - first;
    return (
        <div
            ref={panelRef}
            role="region"
            aria-label={label}
            tabIndex={0}
            className="relative overflow-y-auto [overflow-anchor:none] [scrollbar-width:thin]"
            style={{ height: visible * rowHeight }}
            onScroll={(event) => {
                const top = Math.min(Math.max(0, count - visible) * stride, Math.max(0, event.currentTarget.scrollTop));
                setScroll(top);
                onScroll?.(top, count - Math.floor(top / stride));
            }}
        >
            <div
                className="relative overflow-clip"
                style={{ height: visible * rowHeight + Math.max(0, count - visible) * stride }}
            >
                <div
                    aria-hidden="true"
                    className={columns + ' pointer-events-none sticky top-0'}
                    style={{ height: visible * rowHeight }}
                >
                    <span className="col-start-2 h-full justify-self-center border-l-2 border-dotted border-ink-2" />
                </div>
                {rows.map((number, i) => {
                    const { mean, half, misses, decision, description, select, dialog } = rowAt(number);
                    return (
                        <button
                            type="button"
                            key={number}
                            aria-label={description}
                            aria-haspopup={dialog ? 'dialog' : undefined}
                            onPointerEnter={() => onHighlight?.(number)}
                            onFocus={() => onHighlight?.(number)}
                            onClick={select}
                            style={{ top: first * stride + (start + i - first) * rowHeight, height: rowHeight }}
                            className={`${columns} absolute inset-x-0 w-full cursor-pointer rounded-sm text-xs focus-visible:-outline-offset-2 ${number === active ? 'bg-ink/10' : ''} ${misses ? 'text-red' : 'text-series-1'}`}
                        >
                            <span className="text-left text-ink-2 tabular-nums">{number.toLocaleString('en-US')}</span>
                            <span className="relative mx-1 h-full">
                                <span
                                    className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current"
                                    style={{
                                        left: position(mean - half) + '%',
                                        right: 100 - position(mean + half) + '%',
                                    }}
                                />
                                <span
                                    className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                                    style={{ left: position(mean) + '%' }}
                                />
                            </span>
                            <span className={`text-right whitespace-nowrap ${misses ? 'font-semibold' : 'text-ink'}`}>
                                {decision}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
