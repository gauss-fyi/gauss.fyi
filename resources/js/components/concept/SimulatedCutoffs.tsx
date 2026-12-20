import { RatioTable } from './RatioTable';
import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { CriticalHistogram } from '@/components/viz/SamplingPlots';
import { randomSeed } from '@/lib/examples';
import { alternative } from '@/lib/pValues';
import { DistKind, type Stats } from '@/lib/stats';
import {
    CUTOFF_DRAWS,
    formatCutoff,
    TAIL_AREAS,
    VILLAGE_SAMPLE_SIZE,
    type simulatedCutoffs,
    type StudentProps,
} from '@/lib/studentT';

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
type Sample = ReturnType<typeof simulatedCutoffs>;

export function cutoffSlots(
    { state, update }: StudentProps,
    stats: Stats | undefined,
    sample?: Sample,
    error?: string,
) {
    const { criticalN: n, tailArea: p, side } = state;
    const df = n - 1;
    const i = TAIL_AREAS.indexOf(p);
    const quantiles = TAIL_AREAS.map((area) => (side === 'less' ? area : 1 - area / (side === 'two-sided' ? 2 : 1)));
    const direction = side === 'less' ? 'left' : 'right';
    const student = stats?.quantile_grid(DistKind.StudentT, [df], quantiles);
    const normal = stats?.quantile_grid(DistKind.Normal, [0, 1], quantiles);
    const estimate = sample?.cutoffs[i];
    return {
        df,
        sampleSize: n,
        alpha: alphaLabel(p),
        rate: percent(p),
        tail: side === 'two-sided' ? percent(p / 2) + ' in each tail' : percent(p) + ' in the ' + direction + ' tail',
        extreme:
            side === 'two-sided'
                ? 't-statistics farthest from zero'
                : side === 'less'
                  ? 'smallest t-statistics'
                  : 'largest t-statistics',
        outside: Math.round(CUTOFF_DRAWS * p).toLocaleString('en-US'),
        critical: student ? formatCutoff(student[i], side) : '…',
        estimated: estimate !== undefined ? formatCutoff(estimate, side) : '…',
        simulation: <CriticalValues state={state} update={update} sample={sample} error={error} />,
        cutoffs: stats && student && normal && (
            <RatioTable
                key={df + '-' + (state.criticalSeed || state.seed)}
                df={df}
                seed={state.criticalSeed || state.seed}
                normal={normal[i]}
                student={student[i]}
                side={side}
                alpha={p}
                stats={stats}
            />
        ),
    };
}

function CriticalValues({ state, update, sample, error }: StudentProps & { sample?: Sample; error?: string }) {
    const { criticalN: n, tailArea: p, side } = state;
    const df = n - 1;
    const choices = degrees.includes(df) ? degrees : [...degrees, df].sort((a, b) => a - b);
    const cutoff = sample?.cutoffs[TAIL_AREAS.indexOf(p)];
    const count =
        cutoff === undefined
            ? 0
            : sample?.scores.reduce((total, t) => {
                  const inTail = side === 'less' ? t < cutoff : side === 'greater' ? t > cutoff : Math.abs(t) > cutoff;
                  return total + Number(inTail);
              }, 0);
    const edge = Math.max(6, 2 * Math.ceil(Math.abs(cutoff ?? 0) * 0.65));
    return (
        <figure aria-label="Finding the simulated t critical values" className="flex min-w-0 flex-col gap-3">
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
            <figcaption className="text-center text-sm tabular-nums">
                10,000 samples of size {n} · df = {df}
            </figcaption>
            {error ? (
                <div role="alert">{error}</div>
            ) : !sample || cutoff === undefined ? (
                <div className="grid h-80 place-items-center" role="status">
                    Drawing samples…
                </div>
            ) : (
                <>
                    <CriticalHistogram scores={sample.scores} cutoff={cutoff} edge={edge} side={side} />
                    <div
                        className={
                            row + ' rounded-2xl bg-paper-2 px-3 py-3 text-sm font-semibold tabular-nums text-ink'
                        }
                    >
                        <output className={row}>
                            <span>
                                {side === 'two-sided' ? 'Cutoffs' : 'Cutoff'} {formatCutoff(cutoff, side)}
                            </span>
                            <span className="text-red">
                                {count?.toLocaleString('en-US')} / 10,000 in red ({percent(p)})
                            </span>
                        </output>
                        <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => update({ criticalSeed: randomSeed() })}
                        >
                            Simulate again
                        </button>
                    </div>
                </>
            )}
        </figure>
    );
}
