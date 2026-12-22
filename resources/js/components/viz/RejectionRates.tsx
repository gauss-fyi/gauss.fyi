interface Props {
    title: string;
    subtitle: string;
    names: string[];
    errors: number[];
    count: number;
    targetPercent?: number;
    outcome?: string;
    compact?: boolean;
}

export function RejectionRates({
    title,
    subtitle,
    names,
    errors,
    count,
    targetPercent = 5,
    outcome = 'rejections',
    compact,
}: Props) {
    const rates = errors.map((errors) => (count ? (100 * errors) / count : 0));
    const highest = Math.max(targetPercent * 1.25, ...rates);
    const limit = highest <= 15 ? 15 : highest <= 20 ? 20 : highest <= 40 ? 40 : 100;
    const ticks = limit === 15 ? 3 : 4;
    const target = `${(targetPercent / limit) * 100}%`;

    return (
        <div className={compact ? undefined : 'mt-6'}>
            <div className="flex flex-wrap items-baseline justify-between gap-1">
                <strong className="text-base text-ink sm:text-lg">{title}</strong>
                <span className="text-xs text-ink-2 tabular-nums">{subtitle}</span>
            </div>
            <div className={compact ? 'relative isolate mt-1 pt-6' : 'relative isolate mt-4 pt-6'}>
                <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-ink"
                    style={{ left: `clamp(2.25rem, ${target}, 100% - 2.25rem)` }}
                >
                    {targetPercent}% target
                </span>
                {errors.map((errors, i) => (
                    <div className="mt-4 first-of-type:mt-0" key={i}>
                        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1">
                            <strong className="relative z-10 bg-card pr-1 text-sm text-ink">{names[i]}</strong>
                            <div className="relative z-10 flex items-baseline gap-2 bg-card pl-1 tabular-nums">
                                {count > 0 && (
                                    <span className="text-xs text-ink-2">
                                        {errors.toLocaleString('en-US')} of {count.toLocaleString('en-US')}
                                    </span>
                                )}
                                <strong className="font-mono text-base text-ink">
                                    {count ? rates[i].toFixed(2) + '%' : '—'}
                                </strong>
                            </div>
                        </div>
                        <div
                            className="relative h-5 rounded bg-paper-2"
                            role="img"
                            aria-label={
                                count
                                    ? `${names[i]} ${outcome}: ${rates[i].toFixed(2)}% against a ${targetPercent}% target`
                                    : `${names[i]} ${outcome}: no results yet`
                            }
                        >
                            <div
                                className="h-full rounded bg-red motion-safe:transition-[width] motion-safe:duration-150"
                                style={{ width: `${(rates[i] / limit) * 100}%` }}
                            />
                        </div>
                    </div>
                ))}
                <div
                    className="pointer-events-none absolute top-5 bottom-6 -translate-x-1/2 border-l-2 border-dashed border-ink"
                    style={{ left: target }}
                />
                <div className="relative mt-2 h-4 font-mono text-xs text-ink-2">
                    {Array.from({ length: ticks + 1 }, (_, i) => (
                        <span
                            key={i}
                            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
                            style={{ left: `${(100 * i) / ticks}%` }}
                        >
                            {(limit * i) / ticks}%
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
