import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Derivation } from '@/components/math/Derivation';
import { DotPile } from '@/components/viz/DotPile';
import { IntervalLadder } from '@/components/viz/IntervalLadder';
import { StudentPlot, cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { TrialIntervals } from '@/components/viz/TrialIntervals';
import { Readout } from '@/components/viz/chart';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import type { Stats } from '@/lib/stats';
import {
    MAX_SAMPLES,
    REDUCTION,
    TRIAL_SD,
    compareTrials,
    SAMPLE_SIZE,
    type StudentProps,
    studentDefaults,
    summarizeSamples,
} from '@/lib/studentT';
import { LessonText } from './LessonText';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-3';
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
const fixed = (v: number) => v.toFixed(3);

function SamplingControls({ state, update }: StudentProps) {
    const { step } = state;
    const trial = step === 0;
    const single = step === 2;
    const unit = trial ? 'trial' : 'sample';
    const count = trial ? state.trials : state.count;
    const key = trial ? 'trials' : 'count';
    const [playing, setPlaying] = useState(false);
    const reduced = usePrefersReducedMotion();
    useEffect(() => {
        if (!playing) return;
        if (count >= MAX_SAMPLES || reduced) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(
            () => update({ [key]: Math.min(MAX_SAMPLES, count + Math.ceil(count / 16)) }),
            count < 8 ? 220 : 50,
        );
        return () => window.clearTimeout(timer);
    }, [count, playing, reduced, update, key]);
    const change = (count: number) => {
        setPlaying(false);
        update({ [key]: Math.min(count, MAX_SAMPLES) });
    };
    return (
        <div className={row}>
            {!single && (
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={count === MAX_SAMPLES}
                    onClick={() => (reduced ? change(MAX_SAMPLES) : setPlaying(!playing))}
                >
                    {reduced ? 'Show all' : playing ? 'Pause' : 'Play'}
                </button>
            )}
            {(single ? [1] : trial ? [1, 10, 100, 1000, 10000] : [1, 100, 1000, 10000]).map((amount) => (
                <button
                    type="button"
                    key={amount}
                    className={single ? 'btn btn-primary' : 'btn btn-sm'}
                    disabled={count === MAX_SAMPLES}
                    onClick={() => change(count + amount)}
                >
                    {single ? 'Next sample' : amount === 1 ? `Add 1 ${unit}` : `Add ${amount.toLocaleString('en-US')}`}
                </button>
            ))}
            <button type="button" className="btn btn-sm" onClick={() => change(1)}>
                Reset
            </button>
            <span className="font-mono text-sm">
                {single ? `Sample ${count}` : `${count.toLocaleString('en-US')} ${unit}${count === 1 ? '' : 's'}`}
            </span>
        </div>
    );
}

function TrialResults({ state, stats }: { state: StudentProps['state']; stats: Stats }) {
    const { n, seed, trials, trialSd, reduction } = state;
    const target = Math.min(MAX_SAMPLES, Math.max(2048, 2 ** Math.ceil(Math.log2(trials))));
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, target, seed);
    const limits = useMemo(() => cutoffs(stats, n - 1), [stats, n]);
    const results = useMemo(
        () => (received >= trials ? compareTrials(values, trials, n, reduction, trialSd, limits) : null),
        [values, received, trials, n, reduction, trialSd, limits],
    );
    if (error) return <div role="alert">{error}</div>;
    if (!results) return <div role="status">Drawing trials…</div>;
    return (
        <TrialIntervals
            {...results}
            count={trials}
            expected={reduction === 0 ? [tailAreas(stats, n - 1, limits[0])[1], 0.05] : undefined}
            df={n - 1}
        />
    );
}

function ClinicalTrial({ state, update }: StudentProps) {
    const stats = useStats();
    const { n, reduction, trialSd } = state;
    const [effect, setEffect] = useState(reduction || 10);
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-col items-center gap-3">
                <Choices
                    label="True effect"
                    selected={reduction === 0 ? 'null' : 'effect'}
                    options={[
                        { key: 'null', label: 'No effect · Type I' },
                        { key: 'effect', label: 'Real effect · Type II' },
                    ]}
                    onSelect={(key) => update({ reduction: key === 'null' ? 0 : effect })}
                />
                <div className={row}>
                    <NumberControl
                        label="Patients per trial"
                        {...SAMPLE_SIZE}
                        value={n}
                        onChange={(n) => update({ n })}
                        presets={[3, 5, 10, 25, 50, 100]}
                    />
                    <NumberControl
                        label="True mean reduction"
                        {...REDUCTION}
                        value={reduction}
                        format={(v) => v + ' mmHg'}
                        onChange={(reduction) => {
                            if (reduction > 0) setEffect(reduction);
                            update({ reduction });
                        }}
                    />
                    <NumberControl
                        label="Population SD"
                        {...TRIAL_SD}
                        value={trialSd}
                        format={(v) => v + ' mmHg'}
                        onChange={(trialSd) => update({ trialSd })}
                    />
                </div>
            </div>
            {reduction === 0 ? (
                <LessonText name="trial-false-positive">
                    The true mean difference is zero. If our 95% confidence interval excludes zero, we’ve detected an
                    effect that isn’t there. That’s a <strong>Type I error</strong>. At a 5% significance level, how
                    close does each method get to 5%?
                </LessonText>
            ) : (
                <LessonText name="trial-false-negative">
                    The drug lowers blood pressure by <>{reduction}</> mmHg on average. If our 95% confidence interval
                    includes zero, we’ve missed a real effect. That’s a <strong>Type II error</strong>. The proportion
                    of trials that detect an effect is the <strong>power</strong> of the test.
                </LessonText>
            )}
            <SamplingControls state={state} update={update} />
            <div>
                <LessonText name="trial-interval-key" className="mb-4 text-sm text-ink-2">
                    Each row shows the same trial twice. The dot is the mean difference and the line is its 95%
                    confidence interval. Red marks a wrong decision. Select a row to compare the two intervals.
                </LessonText>
                {stats && <TrialResults key={n} stats={stats} state={state} />}
                <LessonText name="trial-count-key" className="mt-2 text-center text-xs text-ink-2">
                    The graphs show up to the last 16 trials. The percentages use all the trials.
                </LessonText>
            </div>
            <LessonText as="h3" name="trial-cutoffs" className="font-bold text-ink">
                Why do the tests disagree?
            </LessonText>
            <LessonText name="trial-assumptions">
                We draw each patient’s difference independently from a normal distribution. We know the population SD
                because we set it. But in a real trial, we’d have to estimate it. Both tests use the same estimate of
                the standard error (SE). They both test the null hypothesis (H₀) that the true mean difference is zero.
                The only difference is how many standard errors we go in each direction to form the interval.
            </LessonText>
            <LessonText name="trial-tradeoff">
                With few patients, the t cutoff gives us wider intervals. That makes it harder to declare an effect when
                there’s none. It also makes it easier to miss a real effect. Try increasing the number of patients per
                trial. What happens to the two error rates?
            </LessonText>
        </div>
    );
}

function Multiplier({ stats, state, update }: StudentProps & { stats: Stats }) {
    const { n, corrected } = state;
    const df = n - 1;
    const [z, t] = cutoffs(stats, df);
    const cutoff = corrected ? t : z;
    const [normalTail, studentTail] = tailAreas(stats, df, cutoff);
    return (
        <>
            <Choices
                label="Multiplier"
                options={[
                    { key: '0', label: `Normal ±${fixed(z)}` },
                    { key: '1', label: `t ±${fixed(t)}` },
                ]}
                selected={String(corrected)}
                onSelect={(key) => update({ corrected: Number(key) })}
            />
            <StudentPlot stats={stats} df={df} tails={cutoff} />
            <div className={row}>
                <Readout
                    items={[
                        ['Middle of normal curve', pct(1 - normalTail)],
                        ['Middle of t curve', pct(1 - studentTail)],
                    ]}
                />
            </div>
            <LessonText name="t-tail-key" className="text-sm">
                The shaded tails include values outside the two cutoffs. The percentages include the entire
                distribution, even beyond the ends of the graph.
            </LessonText>
        </>
    );
}

function Samples({ stats, state, update }: StudentProps & { stats: Stats }) {
    const { n, seed, count, step, statistic } = state;
    const dark = usePrefersDark();
    const [normalCut, tCut] = useMemo(() => cutoffs(stats, n - 1), [stats, n]);
    const target = Math.min(MAX_SAMPLES, Math.max(2048, 2 ** Math.ceil(Math.log2(count * 2))));
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, target, seed);
    const shown = Math.min(count, received);
    const summary = useMemo(
        () => (shown ? summarizeSamples(values, shown, n, normalCut, tCut) : null),
        [values, shown, n, normalCut, tCut],
    );
    if (error) return <div role="alert">{error}</div>;
    if (!summary || shown < count) return <div role="status">Drawing samples…</div>;
    const { variance, z, t, average, absolute, known, plugIn, corrected } = summary;
    const i = count - 1;
    const lastMean = values[i * 2];
    const sd = Math.sqrt(variance[i]);
    const se = sd / Math.sqrt(n);
    const intervals = (cut: number) =>
        Array.from({ length: Math.min(32, count) }, (_, j) => {
            const index = i - Math.min(32, count) + 1 + j;
            return { center: values[2 * index], half: cut * Math.sqrt(variance[index] / n) };
        });
    const multiplier = state.corrected ? tCut : normalCut;
    const ladder = intervals(multiplier);
    const format = (value: number) => value.toFixed(2);
    // Keep the same vertical scale when switching multipliers on the same samples.
    const span = Math.max(4 / Math.sqrt(n), ...intervals(tCut).map((bar) => Math.abs(bar.center) + bar.half));
    return (
        <>
            <SamplingControls key={step} state={state} update={update} />
            {step === 1 && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['True variance', 1],
                                ['Average variance', fixed(average)],
                                ['Average absolute error', fixed(absolute)],
                            ]}
                        />
                    </div>
                    <DotPile
                        values={variance}
                        received={shown}
                        shown={shown}
                        total={Math.max(50, shown)}
                        center={0}
                        domain={[0, 4]}
                        fixedAxis
                        spread={0.5}
                        unit=""
                        digits={2}
                        item={{ one: 'sample', many: 'samples' }}
                        redrawKey={String(dark)}
                        markers={[
                            { value: 1, label: 'Population 1', tone: 'gold' },
                            { value: average, label: `Average ${format(average)}`, tone: 'ink' },
                        ]}
                        description={`Sample variances for ${count} samples of ${n}. Average absolute error ${fixed(absolute)}.`}
                    />
                    <LessonText name="t-variance-error" className="text-sm">
                        For each sample we measure how far the variance is from 1, regardless of direction. The average
                        of those distances is the average absolute error.
                    </LessonText>
                </>
            )}
            {step === 2 && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['Sample mean', fixed(lastMean)],
                                ['Sample variance', fixed(variance[i])],
                                ['Sample SD', fixed(sd)],
                            ]}
                        />
                    </div>
                    <Derivation
                        lines={[
                            String.raw`\text{True SE}&=\frac{1}{\sqrt{${n}}}\approx ${fixed(1 / Math.sqrt(n))}`,
                            String.raw`\text{Estimated SE}&\approx\frac{${fixed(sd)}}{\sqrt{${n}}}\approx ${fixed(se)}`,
                        ]}
                    />
                    <div className={row}>
                        <Readout items={[['Estimated SE ÷ true SE', pct(sd)]]} />
                    </div>
                </>
            )}
            {step === 3 && (
                <>
                    <Derivation
                        lines={[
                            String.raw`z&\approx\frac{${fixed(lastMean)}-0}{${fixed(1 / Math.sqrt(n))}}\approx ${fixed(z[i])}`,
                            String.raw`t&\approx\frac{${fixed(lastMean)}-0}{${fixed(se)}}\approx ${fixed(t[i])}`,
                        ]}
                    />
                    <Choices
                        label="Histogram of the simulated statistics"
                        options={[
                            { key: '0', label: 'z (known SD)' },
                            { key: '1', label: 't (estimated SD)' },
                        ]}
                        selected={String(statistic)}
                        onSelect={(key) => update({ statistic: Number(key) })}
                    />
                    <StudentPlot stats={stats} df={n - 1} histogram={statistic ? t : z} isT={!!statistic} />
                    <div className={row}>
                        <Readout
                            items={[
                                ['|z| > 1.96', pct(1 - known / count)],
                                ['|t| > 1.96', pct(1 - plugIn / count)],
                            ]}
                        />
                    </div>
                    <LessonText name="t-simulated-scores" className="text-sm">
                        We calculate both statistics for the latest sample above. The bars show the distribution across
                        samples. We count values outside the graph in the percentages.
                    </LessonText>
                </>
            )}
            {step === 5 && (
                <>
                    <div className="overflow-x-auto">
                        <table className="w-full text-right text-sm tabular-nums">
                            <thead>
                                <tr className="border-b border-rule">
                                    <th className="py-2 text-left">Multiplier</th>
                                    <th>Observed coverage</th>
                                    <th>Expected coverage</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[
                                    [
                                        `Normal (× ${fixed(normalCut)})`,
                                        plugIn,
                                        1 - tailAreas(stats, n - 1, normalCut)[1],
                                    ],
                                    [`t (× ${fixed(tCut)})`, corrected, 0.95],
                                ].map(([name, hits, expected], index) => (
                                    <tr
                                        key={name}
                                        className={state.corrected === index ? 'font-semibold text-ink' : ''}
                                    >
                                        <th className="py-2 text-left font-medium">{name}</th>
                                        <td>{pct(Number(hits) / count)}</td>
                                        <td>{pct(Number(expected))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Choices
                        label="Intervals to display"
                        options={[
                            { key: '0', label: 'Normal multiplier' },
                            { key: '1', label: 't multiplier' },
                        ]}
                        selected={String(state.corrected)}
                        onSelect={(key) => update({ corrected: Number(key) })}
                    />
                    <IntervalLadder
                        intervals={ladder}
                        mu={0}
                        span={span}
                        format={format}
                        description={`Latest ${ladder.length} confidence intervals using multiplier ${fixed(multiplier)}. The population mean is zero.`}
                    />
                    <LessonText name="t-intervals-key" className="text-sm">
                        Each vertical line represents one interval. Red intervals miss the population mean of 0. We show
                        up to 32 recent intervals and calculate coverage using all the samples.
                    </LessonText>
                </>
            )}
        </>
    );
}

function Experiment({ state, update }: StudentProps) {
    const stats = useStats();
    const { n, step } = state;
    return (
        <div className="flex min-w-0 flex-col gap-5 py-2">
            <div className={row}>
                <NumberControl
                    label="Sample size (n)"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 3, 5, 10, 25, 50, 100]}
                    onChange={(n) => update({ n, count: studentDefaults.count })}
                />
                <span className="font-mono text-sm">df = {n - 1}</span>
            </div>
            {stats &&
                (step === 4 ? (
                    <Multiplier stats={stats} state={state} update={update} />
                ) : (
                    <Samples key={n} stats={stats} state={state} update={update} />
                ))}
        </div>
    );
}

export function WhyTWalkthrough(props: StudentProps) {
    const slots = { experiment: <Experiment {...props} /> };
    const steps: Step[] = [
        {
            blockKey: 'clinical-trial',
            anchor: 'clinical-trial',
            label: 'A small clinical trial',
            title: 'How often do we get the wrong answer?',
            figure: <ClinicalTrial {...props} />,
        },
        {
            blockKey: 'step-1',
            label: 'Sampling error',
            title: 'An unbiased variance estimate can still be far off',
            slots,
            figure: null,
        },
        {
            blockKey: 'step-2',
            label: 'The standard error',
            title: 'Estimating the standard error of the mean',
            slots,
            figure: null,
        },
        {
            blockKey: 'step-3',
            label: 'From z to t',
            title: 'Measuring the same difference in standard errors',
            slots,
            figure: null,
        },
        { blockKey: 'step-4', label: 'The multiplier', title: 'Leaving 5% in the two tails', slots, figure: null },
        {
            blockKey: 'step-5',
            label: 'Confidence intervals',
            title: 'Comparing normal and t confidence intervals',
            slots,
            figure: null,
        },
    ];
    return <Walkthrough steps={steps} current={props.state.step} onChange={(step) => props.update({ step })} />;
}
