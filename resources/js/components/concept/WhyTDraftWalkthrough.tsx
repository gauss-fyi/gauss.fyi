import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { CatTrail } from '@/components/viz/CatTrail';
import { RejectionRates } from '@/components/viz/RejectionRates';
import { CriticalAreas } from '@/components/viz/SamplingPlots';
import { cutoffs, StudentPlot, tailAreas } from '@/components/viz/StudentPlot';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { randomSeed } from '@/lib/examples';
import { type Stats } from '@/lib/stats';
import { VILLAGE_DRAWS, VILLAGE_SIZES, summarizeSamples, type StudentProps } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-3 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const villageMean = measurement('us', 'km').source(2);
const villageSD = measurement('us', 'km').source(0.4);
const normalCut = 1.96;
type Props = StudentProps & { stats: Stats };

function SampleSize({ state, update }: StudentProps) {
    return (
        <div className={row}>
            <NumberControl
                label="Cats per sample"
                min={2}
                max={1000}
                log
                value={state.n}
                presets={[2, ...VILLAGE_SIZES]}
                onChange={(n) => {
                    if (n !== state.n) update({ n, df: n - 1, villageDraws: 0, count: 0 });
                }}
            />
        </div>
    );
}

function Equations({ n }: { n: number }) {
    const mean = measurement(useUnits(), 'km').number(villageMean, 4);
    return <Tex display>{String.raw`t=\frac{\bar{x}-${mean}}{s/\sqrt{${n}}}`}</Tex>;
}

function Experiment({ state, stats, update }: Props) {
    const { n, seed, step } = state;
    const [playing, setPlaying] = useState(false);
    const reduced = usePrefersReducedMotion();
    const progress = step === 0 ? 'villageDraws' : 'count';
    const count = state[progress];
    const { values, received, error } = useDraws(
        { kind: 'normal-stats', sampleSize: n },
        playing ? VILLAGE_DRAWS : count,
        seed,
    );
    const shown = Math.min(count, received);
    const critical = useMemo(() => cutoffs(stats, n - 1)[1], [stats, n]);
    const samples = useMemo(
        () => summarizeSamples(values, shown, n, normalCut, critical),
        [values, shown, n, critical],
    );
    const done = count === VILLAGE_DRAWS;
    useEffect(() => {
        if (!playing || done || count >= received) return;
        const next = reduced ? VILLAGE_DRAWS : Math.min(VILLAGE_DRAWS, count + Math.max(10, Math.ceil(count / 10)));
        const timer = window.setTimeout(() => {
            update({ [progress]: next });
            if (next === VILLAGE_DRAWS) setPlaying(false);
        }, 70);
        return () => window.clearTimeout(timer);
    }, [playing, done, count, received, reduced, update, progress]);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            {step === 0 && (
                <>
                    <SampleSize state={state} update={update} />
                    <Equations n={n} />
                </>
            )}
            <RejectionRates
                title="Rejection rates"
                subtitle={
                    shown.toLocaleString('en-US') +
                    (shown === 1 ? ' sample' : ' samples') +
                    ' of ' +
                    n.toLocaleString('en-US') +
                    ' cats'
                }
                names={['Normal · ±1.96', 'Student’s t · ±' + critical.toFixed(3)]}
                count={shown}
                errors={[shown - samples.plugIn, shown - samples.corrected]}
            />
            {error && <div role="alert">{error}</div>}
            <div className={row}>
                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                        if (!playing && (done || count < 25)) update({ [progress]: 25 });
                        setPlaying(!playing);
                    }}
                >
                    {playing ? 'Pause' : done ? 'Replay' : 'Play'}
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    disabled={playing || done || shown < count}
                    onClick={() => update({ [progress]: count + 1 })}
                >
                    Draw sample
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                        setPlaying(false);
                        if (step === 0) update({ villageDraws: 0, count: 0, seed: randomSeed() });
                        else update({ count: 0 });
                    }}
                >
                    Reset
                </button>
            </div>
        </div>
    );
}

function ExpectedRates({ state, update, stats }: Props) {
    const { n } = state;
    const sizes = VILLAGE_SIZES.includes(n) ? VILLAGE_SIZES : [...VILLAGE_SIZES, n].sort((a, b) => a - b);
    return (
        <table
            aria-label="Expected rejection rates by cutoff"
            className="w-full text-center text-xs tabular-nums sm:text-sm"
        >
            <thead className="text-ink">
                <tr>
                    <th scope="col" className="py-2 text-left">
                        Cats per sample
                    </th>
                    <th scope="col">Normal cutoffs</th>
                    <th scope="col">t cutoffs</th>
                    <th scope="col">Excess for normal (pp)</th>
                </tr>
            </thead>
            <tbody>
                {sizes.map((size) => {
                    const normalRate = tailAreas(stats, size - 1, normalCut)[1];
                    const tRate = tailAreas(stats, size - 1, cutoffs(stats, size - 1)[1])[1];
                    return (
                        <tr
                            key={size}
                            className={'border-t border-rule ' + (n === size ? 'bg-paper-2 font-bold text-ink' : '')}
                        >
                            <th scope="row" className="py-1 text-left">
                                <button
                                    type="button"
                                    className="btn btn-sm min-w-16 aria-pressed:bg-ink aria-pressed:text-card"
                                    aria-label={'Show histograms for ' + size + ' cats'}
                                    aria-pressed={n === size}
                                    onClick={() => {
                                        if (size !== n) update({ n: size, df: size - 1, villageDraws: 0, count: 0 });
                                    }}
                                >
                                    {size.toLocaleString('en-US')}
                                </button>
                            </th>
                            <td>{percent(normalRate)}</td>
                            <td>{percent(tRate)}</td>
                            <td className="font-semibold text-red">+{(100 * (normalRate - tRate)).toFixed(2)}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

function Histograms({ stats, state, update }: Props) {
    const { n, seed } = state;
    const critical = cutoffs(stats, n - 1)[1];
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, VILLAGE_DRAWS, seed);
    const samples = useMemo(
        () => (received === VILLAGE_DRAWS ? summarizeSamples(values, received, n, normalCut, critical) : null),
        [received, values, n, critical],
    );
    return (
        <div className="@container flex min-w-0 flex-col gap-4">
            <SampleSize state={state} update={update} />
            {error ? (
                <div role="alert">{error}</div>
            ) : samples ? (
                <>
                    <div className="grid gap-5 @xl:grid-cols-2">
                        {[
                            { name: 'Normal', cutoff: normalCut, inside: samples.plugIn },
                            { name: 'Student’s t', cutoff: critical, inside: samples.corrected },
                        ].map(({ name, cutoff, inside }) => (
                            <div key={name} className="min-w-0 text-center">
                                <strong className="text-ink">{name} cutoffs</strong>
                                <StudentPlot
                                    stats={stats}
                                    df={n - 1}
                                    histogram={samples.t}
                                    isT
                                    scoreCutoff={cutoff}
                                    scoreExtent={critical > 5 ? 14 : 6}
                                />
                                <output className="block rounded-xl bg-paper-2 p-2 text-sm">
                                    Outside ±{+cutoff.toFixed(3)}{' '}
                                    <strong className="font-mono text-red">
                                        {percent((received - inside) / received)}
                                    </strong>
                                </output>
                            </div>
                        ))}
                    </div>
                    <LessonText name="score-key" className="text-sm text-ink-2">
                        Both orange curves show the t-distribution with <>{n - 1}</>{' '}
                        <>{n === 2 ? 'degree' : 'degrees'}</> of freedom. The percentages include all 10,000 samples,
                        even those beyond the ends of the axes.
                    </LessonText>
                </>
            ) : (
                <div role="status" className="min-h-80">
                    Drawing samples…
                </div>
            )}
        </div>
    );
}

function CriticalValues({ state, stats, update }: Props) {
    const { n, corrected } = state;
    const critical = cutoffs(stats, n - 1)[1];
    const outside = tailAreas(stats, n - 1, corrected ? critical : normalCut)[1];
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <SampleSize state={state} update={update} />
            <CriticalAreas stats={stats} df={n - 1} normalCut={normalCut} tCut={critical} corrected={!!corrected} />
            <div className={row}>
                <Choices
                    label="Cutoffs for the t statistic"
                    options={[
                        { key: '0', label: 'Normal ±1.96' },
                        { key: '1', label: 'Student’s t ±' + critical.toFixed(3) },
                    ]}
                    selected={String(corrected)}
                    onSelect={(key) => update({ corrected: Number(key) })}
                />
            </div>
            <output className={row + ' text-sm tabular-nums'}>
                <span>
                    {n - 1} {n === 2 ? 'degree' : 'degrees'} of freedom
                </span>
                <strong className="text-red">Both tails {percent(outside)}</strong>
                {!corrected && <span className="text-series-2">Excess {percent(outside - 0.05)}</span>}
            </output>
        </div>
    );
}

export function WhyTDraftWalkthrough(props: StudentProps) {
    const stats = useStats();
    const distance = measurement(useUnits(), 'km');
    const { n, step } = props.state;
    const experiment = stats && <Experiment key={step + '-' + n} {...props} stats={stats} />;
    const steps: Step[] = [
        {
            anchor: 'sample-means',
            label: 'Sampling',
            title: 'Sampling and the null hypothesis',
            slots: {
                cat: (
                    <svg
                        role="img"
                        aria-label="A cat’s route through the village"
                        viewBox="0 0 220 120"
                        className="mx-auto mb-2 block w-44 sm:float-right sm:ml-5 sm:w-52"
                    >
                        <CatTrail />
                    </svg>
                ),
                sampleSize: n,
                mean: distance.format(villageMean),
                sd: distance.format(villageSD),
                scores: experiment,
            },
            figure: null,
        },
        {
            anchor: 'sample-size',
            previousAnchor: 'estimating-the-standard-error',
            label: 'Sample size',
            title: 'The effect of sample size',
            slots: {
                rates: stats && <ExpectedRates {...props} stats={stats} />,
                mean: distance.format(villageMean),
                sampleSize: n,
                equations: <Equations n={n} />,
                histograms: stats && <Histograms {...props} stats={stats} />,
            },
            figure: null,
        },
        {
            anchor: 'critical-values',
            previousAnchor: ['the-extra-mistakes', 'a-randomized-trial'],
            label: 'Critical values',
            title: 'How the t-distribution corrects the problem',
            slots: {
                sampleSize: n,
                critical: stats && cutoffs(stats, n - 1)[1].toFixed(3),
                tails: stats && <CriticalValues {...props} stats={stats} />,
                comparison: experiment,
            },
            figure: null,
        },
    ];
    return <Walkthrough steps={steps} current={step} onChange={(step) => props.update({ step })} />;
}
