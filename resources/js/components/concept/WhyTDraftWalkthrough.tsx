import { useEffect, useMemo, useState } from 'react';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { CatTrail } from '@/components/viz/CatTrail';
import { RejectionRates } from '@/components/viz/RejectionRates';
import { StandardErrorPlot, signedPercent } from '@/components/viz/StandardErrorPlot';
import { CriticalAreas } from '@/components/viz/SamplingPlots';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { randomSeed } from '@/lib/examples';
import { type Stats } from '@/lib/stats';
import { VILLAGE_DRAWS, VILLAGE_SIZES, villageRejections, type StudentProps } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { Prose } from './Prose';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-3 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const villageMean = measurement('us', 'km').source(2);
const villageSD = measurement('us', 'km').source(0.4);
const normalCut = 1.96;
type Props = StudentProps & { stats: Stats };
const sampleSize = (state: StudentProps['state']) => (state.step === 2 ? state.criticalN : state.n);

function SampleSize({ state, update }: StudentProps) {
    const n = sampleSize(state);
    return (
        <div className={row}>
            <NumberControl
                label="Cats per sample"
                min={2}
                max={1000}
                log
                value={n}
                presets={[2, ...VILLAGE_SIZES]}
                onChange={(size) => {
                    if (size === n) return;
                    if (state.step === 2) update({ criticalN: size, count: 0 });
                    else update({ n: size, df: size - 1, villageDraws: 0 });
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
    const { seed, step } = state;
    const n = sampleSize(state);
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

function ExpectedRates({ n, stats, highlight = n }: { n: number; stats: Stats; highlight?: number }) {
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
                            aria-current={highlight === size ? true : undefined}
                            className={
                                'border-t border-rule ' + (highlight === size ? 'bg-paper-2 font-bold text-ink' : '')
                            }
                        >
                            <th scope="row" className="py-1 text-left">
                                {size.toLocaleString('en-US')}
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

function CriticalValues({ state, stats, update }: Props) {
    const { criticalN: n, corrected } = state;
    const critical = cutoffs(stats, n - 1)[1];
    const cutoff = normalCut + corrected * (critical - normalCut);
    const groups = stats.rejection_by_sample_sd(n, cutoff);
    const average = (groups[1] + groups[3] + groups[5] + groups[7]) / 4;
    const outside = tailAreas(stats, n - 1, cutoff)[1];
    const multiplier = (i: number) => (1 / groups[2 * i]).toFixed(2);
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <SampleSize state={state} update={update} />
            <table
                aria-label="Rejection rates by estimated standard error"
                className="w-full text-right text-xs tabular-nums sm:text-sm"
            >
                <thead className="text-ink">
                    <tr>
                        <th scope="col" className="py-2 text-left">
                            Estimated SE
                        </th>
                        <th scope="col">
                            <Tex>{'\\sigma/s'}</Tex>
                        </th>
                        <th scope="col" className="pl-2">
                            Reject <Tex>H_0</Tex> in group
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {['Lowest 25%', 'Second 25%', 'Third 25%', 'Highest 25%'].map((label, i) => {
                        const rate = groups[2 * i + 1];
                        return (
                            <tr key={label} className="border-t border-rule">
                                <th scope="row" className="py-2 text-left font-medium">
                                    {label}
                                </th>
                                <td className="whitespace-nowrap">
                                    {i === 0
                                        ? '≥ ' + multiplier(i)
                                        : i === 3
                                          ? '< ' + multiplier(i - 1)
                                          : multiplier(i) + '–' + multiplier(i - 1)}
                                </td>
                                <td className="pl-3">
                                    <div className="flex items-center justify-end gap-2">
                                        <span className="hidden h-2 max-w-32 grow rounded-full bg-paper-2 min-[390px]:block">
                                            <span
                                                className="block h-full rounded-full bg-series-1"
                                                style={{ width: percent(rate) }}
                                            />
                                        </span>
                                        <span className="w-16 font-mono">{percent(rate)}</span>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot className="border-t-2 border-ink-3 font-semibold text-ink">
                    <tr>
                        <th scope="row" colSpan={2} className="py-2 text-left">
                            Average of the four groups
                        </th>
                        <td className="font-mono">{percent(average)}</td>
                    </tr>
                </tfoot>
            </table>
            <div className={row}>
                <NumberControl
                    label="Cutoffs"
                    min={0}
                    max={1}
                    step={0.01}
                    value={corrected}
                    format={() => '±' + cutoff.toFixed(3)}
                    onChange={(value) => update({ corrected: value })}
                />
                {['Normal ±1.96', 'Student’s t ±' + critical.toFixed(3)].map((label, index) => (
                    <button
                        type="button"
                        key={label}
                        className="btn btn-sm aria-pressed:bg-ink aria-pressed:text-card"
                        aria-pressed={corrected === index}
                        onClick={() => update({ corrected: index })}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <CriticalAreas stats={stats} df={n - 1} cutoff={cutoff} tCut={critical} />
            <output className={row + ' text-sm tabular-nums'}>
                <span>
                    {n - 1} {n === 2 ? 'degree' : 'degrees'} of freedom
                </span>
                <strong className="text-red">Both tails {percent(outside)}</strong>
                {corrected < 1 && <span className="text-series-2">Excess {percent(outside - 0.05)}</span>}
            </output>
        </div>
    );
}

export function WhyTDraftWalkthrough(props: StudentProps) {
    const stats = useStats();
    const distance = measurement(useUnits(), 'km');
    const { n, step, criticalN } = props.state;
    const experiment = stats && <Experiment key={step + '-' + sampleSize(props.state)} {...props} stats={stats} />;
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
            label: 'Nature of problem',
            title: 'Quantifying the uncertainty caused by estimating the standard deviation with a sample',
            renderBody: (text) => (
                <Prose
                    text={text}
                    className="flex max-w-2xl flex-col gap-4 [&>h3]:mt-5 [&>h3]:text-xl [&>h3]:font-bold [&>p_strong]:text-inherit"
                    slots={{
                        seEstimate: <StandardErrorExample />,
                        rates: stats && <ExpectedRates n={n} stats={stats} />,
                    }}
                />
            ),
            figure: null,
        },
        {
            anchor: 'critical-values',
            previousAnchor: ['the-extra-mistakes', 'a-randomized-trial'],
            label: 'How it is fixed',
            title: 'How the t-distribution accounts for uncertainty in the estimated standard error',
            slots: {
                rates: stats && <ExpectedRates n={n} stats={stats} highlight={5} />,
                sampleSize: criticalN,
                normalRate: stats && percent(tailAreas(stats, criticalN - 1, normalCut)[1]),
                critical: stats && cutoffs(stats, criticalN - 1)[1].toFixed(3),
                tails: stats && <CriticalValues {...props} stats={stats} />,
                comparison: experiment,
            },
            figure: null,
        },
    ];
    return <Walkthrough steps={steps} current={step} onChange={(step) => props.update({ step })} />;
}
