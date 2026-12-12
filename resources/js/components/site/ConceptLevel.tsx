import type { Concept } from '@/types/concept';

const bars = { Beginner: 1, Intermediate: 2, Advanced: 3 };

export function ConceptLevel({ level }: Pick<Concept, 'level'>) {
    return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2">
            <span aria-hidden="true" className="flex items-end gap-0.5">
                {[1, 2, 3].map((bar) => (
                    <span
                        key={bar}
                        className={`w-[3px] rounded-sm ${bar <= bars[level] ? 'bg-ink-2' : 'bg-rule'}`}
                        style={{ height: 3 + bar * 3 }}
                    />
                ))}
            </span>
            {level}
        </span>
    );
}
