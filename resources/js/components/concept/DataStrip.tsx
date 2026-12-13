import type { ReactNode } from 'react';

// Cover the space above the label as the lesson scrolls underneath. On short
// screens, let the controls scroll away so there's room to use the chart.
export function DataStrip({ children }: { children: ReactNode }) {
    return (
        <div className="z-10 -mx-1 bg-card pt-3 pb-1 [@media(min-height:32rem)]:sticky [@media(min-height:32rem)]:top-(--site-bar-height)">
            <div
                role="group"
                aria-label="Data"
                className="relative flex flex-col gap-1 rounded-2xl border-2 border-ink bg-card px-3 py-2.5 shadow-[2px_2px_0_var(--color-ink)]"
            >
                <span
                    aria-hidden="true"
                    className="absolute -top-3 left-5 rounded-full border-2 border-ink bg-card px-2.5 py-px text-xs font-bold text-ink"
                >
                    Data
                </span>
                {children}
            </div>
        </div>
    );
}
