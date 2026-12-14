import type { ReactNode } from 'react';

export function DataStrip({ children }: { children: ReactNode }) {
    return (
        <div
            role="group"
            aria-label="Data"
            className="relative -mx-1 mt-3 mb-1 flex flex-col gap-1 rounded-2xl border-2 border-ink bg-card px-3 py-2.5 shadow-[2px_2px_0_var(--color-ink)]"
        >
            <span
                aria-hidden="true"
                className="absolute -top-3 left-5 rounded-full border-2 border-ink bg-card px-2.5 py-px text-xs font-bold text-ink"
            >
                Data
            </span>
            {children}
        </div>
    );
}
