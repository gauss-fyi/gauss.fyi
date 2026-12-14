import type { ReactNode } from 'react';

export interface Mode<K> {
    key: K;
    title: ReactNode;
    // What can and can't move in this mode, one short line each.
    lines: readonly ReactNode[];
}

interface Props<K> {
    // Read by screen readers, such as "Fixed or free mean".
    label: string;
    modes: readonly Mode<K>[];
    active: K;
    onSelect: (key: K) => void;
}

// Every mode a figure can be in, side by side, with the active one highlighted.
// Clicking a box switches to it, so the boxes are a radio group.
export function ModeCards<K extends string | boolean>({ label, modes, active, onSelect }: Props<K>) {
    return (
        <div role="radiogroup" aria-label={label} className="grid gap-3 sm:grid-cols-2">
            {modes.map((mode) => {
                const isActive = mode.key === active;

                return (
                    <div
                        key={String(mode.key)}
                        role="radio"
                        aria-checked={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={(event) => {
                            if (!(event.target as Element).closest('button, a')) onSelect(mode.key);
                        }}
                        onKeyDown={(event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key !== ' ' && event.key !== 'Enter') return;
                            event.preventDefault();
                            onSelect(mode.key);
                        }}
                        className={`flex cursor-pointer flex-col gap-1.5 rounded-2xl border-2 px-4 py-3 text-[15px] leading-relaxed transition-colors focus-visible:outline-2 focus-visible:outline-focus ${
                            isActive
                                ? 'border-ink bg-card text-ink-2'
                                : 'border-rule bg-paper-2/50 text-ink-3 hover:border-ink-3'
                        }`}
                    >
                        <span className={`font-semibold ${isActive ? 'text-ink' : ''}`}>{mode.title}</span>
                        <ul className="flex list-disc flex-col gap-1 pl-5">
                            {mode.lines.map((line, index) => (
                                <li key={index}>{line}</li>
                            ))}
                        </ul>
                    </div>
                );
            })}
        </div>
    );
}
