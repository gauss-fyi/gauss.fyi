import { Tex } from '@/components/math/Tex';
import { CriticalHistogram } from '@/components/viz/SamplingPlots';
import { randomSeed } from '@/lib/examples';
import { DistKind, type Stats } from '@/lib/stats';
import { CUTOFF_DRAWS, TAIL_AREAS, type simulatedCutoffs, type StudentProps } from '@/lib/studentT';

const degrees = [4, 5, 10, 25, 50, 100];
const quantiles = TAIL_AREAS.map((p) => 1 - p / 2);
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
    const { criticalN: n, tailArea: p } = state;
    const df = n - 1;
    const i = TAIL_AREAS.indexOf(p);
    const student = stats?.quantile_grid(DistKind.StudentT, [df], quantiles);
    const normal = stats?.quantile_grid(DistKind.Normal, [0, 1], quantiles);
    const estimate = sample?.cutoffs[i];
    return {
        df,
        sampleSize: n,
        target: percent(p),
        half: percent(p / 2),
        outside: Math.round(CUTOFF_DRAWS * p).toLocaleString('en-US'),
        critical: student?.[i].toFixed(3) ?? '…',
        estimated: estimate?.toFixed(3) ?? '…',
        simulation: <CriticalValues state={state} update={update} sample={sample} error={error} />,
        cutoffs: student && normal && (
            <table
                aria-label="Simulated and true critical values"
                className="w-full text-right text-xs tabular-nums sm:text-sm"
            >
                <caption className="mb-2 text-sm font-semibold text-ink">Two-sided critical values · df = {df}</caption>
                <thead className="text-ink">
                    <tr>
                        <th className="py-2 text-left" scope="col">
                            Both tails
                        </th>
                        <th scope="col">
                            Simulated <Tex>t</Tex>
                        </th>
                        <th scope="col">
                            True <Tex>t</Tex>
                        </th>
                        <th scope="col">
                            <Tex>z</Tex>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {TAIL_AREAS.map((area, k) => (
                        <tr
                            key={area}
                            aria-current={area === p}
                            className={
                                'relative border-t border-rule hover:bg-paper-2 ' +
                                (area === p ? 'bg-series-1/10 font-bold text-ink' : '')
                            }
                        >
                            <th scope="row" className="text-left">
                                <button
                                    type="button"
                                    aria-pressed={area === p}
                                    className="min-h-10 w-full min-w-8 cursor-pointer py-2 text-left underline decoration-rule underline-offset-4 after:absolute after:inset-0"
                                    onClick={() => update({ tailArea: area })}
                                >
                                    {percent(area)}
                                </button>
                            </th>
                            <td>{sample ? '±' + sample.cutoffs[k].toFixed(3) : '…'}</td>
                            <td>±{student[k].toFixed(3)}</td>
                            <td>±{normal[k].toFixed(3)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        ),
    };
}

function CriticalValues({ state, update, sample, error }: StudentProps & { sample?: Sample; error?: string }) {
    const { criticalN: n, tailArea: p } = state;
    const df = n - 1;
    const choices = degrees.includes(df) ? degrees : [...degrees, df].sort((a, b) => a - b);
    const cutoff = sample?.cutoffs[TAIL_AREAS.indexOf(p)];
    const edge = Math.max(6, 2 * Math.ceil((cutoff ?? 0) * 0.65));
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
            <div role="group" aria-label="Both tails" className={row + ' max-sm:gap-1'}>
                <span className="text-sm font-semibold text-ink max-sm:w-full max-sm:text-center">Both tails</span>
                {TAIL_AREAS.map((area) => (
                    <button
                        type="button"
                        key={area}
                        className={pill}
                        aria-pressed={area === p}
                        onClick={() => update({ tailArea: area })}
                    >
                        {percent(area)}
                    </button>
                ))}
            </div>
            <figcaption className="text-center text-sm tabular-nums">
                10,000 samples of {n} cats · df = {df}
            </figcaption>
            {error ? (
                <div role="alert">{error}</div>
            ) : !sample || cutoff === undefined ? (
                <div className="grid h-80 place-items-center" role="status">
                    Drawing samples…
                </div>
            ) : (
                <>
                    <CriticalHistogram scores={sample.scores} cutoff={cutoff} edge={edge} />
                    <div
                        className={
                            row + ' rounded-2xl bg-paper-2 px-3 py-3 text-sm font-semibold tabular-nums text-ink'
                        }
                    >
                        <output className={row}>
                            <span>Cutoffs ±{cutoff.toFixed(3)}</span>
                            <span className="text-red">
                                {sample.scores
                                    .reduce((total, t) => total + Number(Math.abs(t) > cutoff), 0)
                                    .toLocaleString('en-US')}{' '}
                                / 10,000 outside ({percent(p)})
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
