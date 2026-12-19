import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { CatTrail } from '@/components/viz/CatTrail';
import { RejectionRates } from '@/components/viz/RejectionRates';
import { StandardErrorPlot, signedPercent } from '@/components/viz/StandardErrorPlot';
import { CriticalAreas } from '@/components/viz/SamplingPlots';
import { cutoffs, StudentPlot, tailAreas } from '@/components/viz/StudentPlot';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { randomSeed } from '@/lib/examples';
import { type Stats } from '@/lib/stats';
import { VILLAGE_DRAWS, VILLAGE_SIZES, villageRejections, type StudentProps } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-3 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const villageMean = measurement('us', 'km').source(2);
const villageSD = measurement('us', 'km').source(0.4);
const normalCut = 1.96;
const drawCount = VILLAGE_DRAWS.toLocaleString('en-US');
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
        { kind: 'normal-t', sampleSize: n },
        playing ? VILLAGE_DRAWS : count,
        seed,
    );
    const shown = Math.min(count, received);
    const critical = useMemo(() => cutoffs(stats, n - 1)[1], [stats, n]);
    const rejections = useMemo(() => villageRejections(values, shown, normalCut, critical), [values, shown, critical]);
    const done = count === VILLAGE_DRAWS;
    const ready = received > count;
    useEffect(() => {
        if (!playing || done || !ready) return;
        const next = reduced ? VILLAGE_DRAWS : Math.min(VILLAGE_DRAWS, Math.ceil(count * 1.13));
        const timer = window.setTimeout(() => {
            update({ [progress]: next });
            if (next === VILLAGE_DRAWS) setPlaying(false);
        }, 45);
        return () => window.clearTimeout(timer);
    }, [playing, done, count, ready, reduced, update, progress]);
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
                errors={rejections}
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

function StandardErrorExample() {
    const [error, setError] = useState(0);
    const distance = measurement(useUnits(), 'km');
    const trueSE = villageSD / Math.sqrt(4);
    const baseline = 1.5;
    const difference = baseline * trueSE;
    const estimate = trueSE * (1 + error / 100);
    const score = difference / estimate;
    const change = signedPercent(100 * (score / baseline - 1));
    return (
        <figure aria-label="Effect of estimating the standard error" className="flex min-w-0 flex-col gap-3">
            <LessonText name="se-example" className="text-sm text-ink-2">
                Suppose a sample of 4 cats has a mean of <>{distance.format(villageMean + difference, 4)}</>. The true
                standard error is <>{distance.format(trueSE, 4)}</>. Drag the orange dot to change the estimated
                standard error.
            </LessonText>
            <StandardErrorPlot error={error} baseline={baseline} onChange={setError} />
            <output className="flex flex-wrap items-center justify-evenly gap-3 rounded-2xl bg-paper-2 px-3 py-4 text-sm tabular-nums text-ink">
                <Tex>{String.raw`\displaystyle t=\frac{${distance.number(villageMean + difference, 4)}-${distance.number(villageMean, 4)}}{${distance.number(estimate, 4)}}\approx ${score.toFixed(2)}`}</Tex>
                <div className="grid grid-cols-[auto_auto] gap-x-3 gap-y-1 text-ink-2">
                    <span>SE error</span>
                    <strong className="text-right font-mono text-ink">{signedPercent(error)}</strong>
                    <span>
                        Change in <Tex>t</Tex>
                    </span>
                    <strong className="text-right font-mono text-ink">{change}</strong>
                </div>
            </output>
        </figure>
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
    const { values, received, error } = useDraws({ kind: 'normal-t', sampleSize: n }, VILLAGE_DRAWS, seed);
    const rejections = useMemo(
        () => (received === VILLAGE_DRAWS ? villageRejections(values, received, normalCut, critical) : null),
        [received, values, critical],
    );
    return (
        <div className="@container flex min-w-0 flex-col gap-4">
            <SampleSize state={state} update={update} />
            {error ? (
                <div role="alert">{error}</div>
            ) : rejections ? (
                <>
                    <div className="grid gap-5 @xl:grid-cols-2">
                        {[
                            { name: 'Normal', cutoff: normalCut, outside: rejections[0] },
                            { name: 'Student’s t', cutoff: critical, outside: rejections[1] },
                        ].map(({ name, cutoff, outside }) => (
                            <div key={name} className="min-w-0 text-center">
                                <strong className="text-ink">{name} cutoffs</strong>
                                <StudentPlot
                                    stats={stats}
                                    df={n - 1}
                                    histogram={values}
                                    isT
                                    scoreCutoff={cutoff}
                                    scoreExtent={critical > 5 ? 14 : 6}
                                />
                                <output className="block rounded-xl bg-paper-2 p-2 text-sm">
                                    Outside ±{+cutoff.toFixed(3)}{' '}
                                    <strong className="font-mono text-red">
                                        {((100 * outside) / received).toFixed(2) + '%'}
                                    </strong>
                                </output>
                            </div>
                        ))}
                    </div>
                    <LessonText name="score-key" className="text-sm text-ink-2">
                        Both orange curves show the t-distribution with <>{n - 1}</>{' '}
                        <>{n === 2 ? 'degree' : 'degrees'}</> of freedom. The percentages include all <>{drawCount}</>{' '}
                        samples, even those beyond the ends of the axes.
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
                seEstimate: <StandardErrorExample />,
                rates: stats && <ExpectedRates {...props} stats={stats} />,
                mean: distance.format(villageMean),
                sampleSize: n,
                drawCount,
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
