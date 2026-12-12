import type { Concept } from '@/types/concept';

const bars = { Beginner: 1, Intermediate: 2, Advanced: 3 };

export function DifficultyLevel({ level, compact = false }: { level: Concept['level']; compact?: boolean }) {
    const unit = compact ? 2 : 3;

    return (
        <span
            title={compact ? level : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold ${compact ? 'text-ink-3' : 'text-ink-2'}`}
        >
            <span aria-hidden="true" className="flex items-end gap-0.5">
                {[1, 2, 3].map((bar) => (
                    <span
                        key={bar}
                        className={`rounded-sm ${bar <= bars[level] ? 'bg-current' : 'bg-rule'}`}
                        style={{ width: unit, height: unit * (bar + 1) }}
                    />
                ))}
            </span>
            <span className={compact ? 'sr-only' : undefined}>{level}</span>
        </span>
    );
}
