import { setUnits, useUnits } from '@/hooks/useUnits';

export function UnitSwitch() {
    const current = useUnits();
    return (
        <div role="group" aria-label="Measurement units" className="flex items-center rounded-full bg-paper-2 p-1">
            {(
                [
                    ['us', '🇺🇸', 'US'],
                    ['metric', '🇬🇧', 'Metric'],
                ] as const
            ).map(([system, flag, label]) => (
                <button
                    key={system}
                    type="button"
                    aria-pressed={current === system}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-2 hover:text-ink aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-sm"
                    onClick={() => setUnits(system)}
                >
                    <span aria-hidden="true" className="text-base">
                        {flag}
                    </span>
                    {label}
                </button>
            ))}
        </div>
    );
}
