import { RatioTable } from './RatioTable';
import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { randomSeed } from '@/lib/examples';
import { alternative } from '@/lib/pValues';
import { DistKind, type Stats } from '@/lib/stats';
import { TAIL_AREAS, VILLAGE_SAMPLE_SIZE, type StudentProps } from '@/lib/studentT';

const degrees = [4, 5, 10, VILLAGE_SAMPLE_SIZE - 1, 25, 50, 100];
const tests = [
    { key: 'less', label: 'One-sided (left)' },
    { key: 'two-sided', label: 'Two-sided' },
    { key: 'greater', label: 'One-sided (right)' },
];
const alphaLabel = (area: number) => area.toFixed(area === 0.025 || area === 0.001 ? 3 : 2);
const levels = TAIL_AREAS.map((area) => ({ key: String(area), label: alphaLabel(area) }));
const percent = (p: number) => Number((100 * p).toFixed(3)) + '%';
const row = 'flex flex-wrap items-center justify-center gap-x-2 gap-y-2';
const pill =
    'min-h-8 min-w-8 rounded-full border-2 border-rule bg-card px-2 font-mono text-xs text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card';
export function cutoffSlots(props: StudentProps, stats: Stats | undefined) {
    return {
        rate: percent(props.state.tailArea),
        cutoffs: stats && <CriticalValues {...props} stats={stats} />,
    };
}

function CriticalValues({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { criticalN: n, tailArea: p, side } = state;
    const df = n - 1;
    const seed = state.criticalSeed || state.seed;
    const choices = degrees.includes(df) ? degrees : [...degrees, df].sort((a, b) => a - b);
    const quantile = side === 'less' ? p : 1 - p / (side === 'two-sided' ? 2 : 1);
    const [student] = stats.quantile_grid(DistKind.StudentT, [df], [quantile]);
    const [normal] = stats.quantile_grid(DistKind.Normal, [0, 1], [quantile]);
    return (
        <figure aria-label="Weighted rejection rates" className="flex min-w-0 flex-col gap-3">
            <div role="group" aria-label="Degrees of freedom" className={row + ' max-sm:gap-1'}>
                <span className="text-sm font-semibold text-ink max-sm:w-full max-sm:text-center">
                    Degrees of freedom
                </span>
                {choices.map((value) => (
                    <button
                        type="button"
                        key={value}
                        className={pill}
                        aria-pressed={value === df}
                        onClick={() => update({ criticalN: value + 1 })}
                    >
                        {value}
                    </button>
                ))}
            </div>
            <div className="@container flex justify-center @max-md:[&_[role=radiogroup]]:flex-col">
                <Choices
                    label="Test"
                    options={tests}
                    selected={side}
                    onSelect={(key) => update({ side: alternative(key) })}
                />
            </div>
            <div
                className={
                    row + ' [&_[role=radiogroup]]:justify-center [&_[role=radio]]:px-2 [&_[role=radio]]:font-mono'
                }
            >
                <Tex>\alpha =</Tex>
                <Choices
                    label="Significance level"
                    options={levels}
                    selected={String(p)}
                    onSelect={(key) => update({ tailArea: Number(key) })}
                />
            </div>
            <RatioTable
                key={df + '-' + seed}
                df={df}
                seed={seed}
                normal={normal}
                student={student}
                side={side}
                alpha={p}
                stats={stats}
            />
            <div className={row}>
                <button type="button" className="btn btn-sm" onClick={() => update({ criticalSeed: randomSeed() })}>
                    Simulate again
                </button>
            </div>
        </figure>
    );
}
