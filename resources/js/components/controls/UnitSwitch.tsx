import { useSetUnits, useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';

const labels: Record<string, string> = { mi: 'Miles', km: 'Km', lb: 'Pounds', in: 'Inches' };

export function UnitSwitch({ units }: { units: string[] }) {
    const current = useUnits();
    const setUnits = useSetUnits();
    const choices = [...new Set(units)]
        .map((unit) => (unit === '°F' ? ['°F', '°C'] : [measurement('us', unit).symbol, unit]))
        .filter(([a, b]) => a !== b);
    if (!choices.length) return null;
    const label = (index: number) => {
        const symbol = choices.map((pair) => pair[index]).join(' + ');
        return labels[symbol] ?? symbol;
    };
    return (
        <div role="group" aria-label="Measurement units" className="flex items-center rounded-full bg-paper-2 p-1">
            {(['us', 'metric'] as const).map((system, i) => (
                <button
                    key={system}
                    type="button"
                    aria-pressed={current === system}
                    className="min-h-8 rounded-full px-3 text-sm font-semibold text-ink-2 hover:text-ink aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-sm"
                    onClick={() => setUnits(system)}
                >
                    {label(i)}
                </button>
            ))}
        </div>
    );
}
