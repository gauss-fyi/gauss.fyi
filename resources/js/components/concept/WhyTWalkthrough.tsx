import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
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
    MAX_TRIALS,
    TRIAL_SD,
    TRIAL_SIZE,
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
    const limit = trial ? MAX_TRIALS : MAX_SAMPLES;
    const single = step === 2;
    const unit = trial ? 'trial' : 'sample';
    const count = trial ? state.trials : state.count;
    const key = trial ? 'trials' : 'count';
    const [playing, setPlaying] = useState(false);
    const reduced = usePrefersReducedMotion();
    useEffect(() => {
        if (!playing) return;
        if (count >= limit || reduced) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(
            () => update({ [key]: Math.min(limit, count + Math.ceil(count / 16)) }),
            count < (trial ? 16 : 8) ? 220 : 50,
        );
        return () => window.clearTimeout(timer);
    }, [count, playing, reduced, update, key, limit, trial]);
    const change = (count: number) => {
        setPlaying(false);
        update({ [key]: Math.min(count, limit) });
    };
    return (
        <div className={row}>
            {!single && (
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={count === limit}
                    onClick={() => (reduced ? change(limit) : setPlaying(!playing))}
                >
                    {reduced ? 'Show all' : playing ? 'Pause' : 'Play'}
                </button>
            )}
            {(single ? [1] : trial ? [1, 10, 100, 1000, 10000, 100000] : [1, 100, 1000, 10000]).map((amount) => (
                <button
                    type="button"
                    key={amount}
                    className={single ? 'btn btn-primary' : 'btn btn-sm'}
                    disabled={count === limit}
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
    const { students: n, seed, trials, trialSd } = state;
    const target = Math.min(MAX_TRIALS, Math.max(2048, 2 ** Math.ceil(Math.log2(trials))));
    const { values, received, error } = useDraws({ kind: 'score-stats', sampleSize: n / 2 }, 2 * target, seed);
    const df = n - 2;
    const limits = useMemo(() => cutoffs(stats, df), [stats, df]);
    const shown = Math.min(Math.floor(received / 2), trials);
    const [results, setResults] = useState<ReturnType<typeof compareTrials>>();
    useEffect(() => {
        if (shown) setResults((previous) => compareTrials(values, shown, n, trialSd, limits, previous));
    }, [values, shown, n, trialSd, limits]);
    if (error) return <div role="alert">{error}</div>;
    if (!results) return <div role="status">Drawing trials…</div>;
    const extra = results.methods[0].errors - results.methods[1].errors;
    return (
        <>
            <TrialIntervals {...results} df={df} />
            {extra === 0 ? (
                <LessonText name="trial-equal-counts" className="mt-4 text-sm text-ink-2">
                    Both cutoffs produced the same number of false positives.
                </LessonText>
            ) : (
                <LessonText name="trial-count-key" className="mt-4 text-sm text-ink-2">
                    With <>{n}</> students per trial, the normal cutoff produced <>{extra.toLocaleString('en-US')}</>{' '}
                    more false <>{extra === 1 ? 'positive' : 'positives'}</> than the t cutoff.
                </LessonText>
            )}
        </>
    );
}

function SchoolTrial({ state, update }: StudentProps) {
    const stats = useStats();
    const { students, trialSd } = state;
    const changeSetting = (setting: 'students' | 'trialSd', value: number) => {
        if (state[setting] === value) return;
        update({ [setting]: value, trials: 1 });
    };
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <LessonText as="h3" name="trial-sampling-uncertainty" className="font-bold text-ink">
                Simulating Sampling Uncertainty: Student's vs. Normal Distribution
            </LessonText>
            <LessonText name="trial-curricula">
                Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of
                students, so it randomly assigns half of them to learn under the new curriculum and half to learn under
                the existing one. The school makes sure that neither students nor instructors share notes or otherwise
                allow “cross-contamination” between groups. (This is imaginary, after all.)
            </LessonText>
            <LessonText name="trial-true-scores">
                Now, imagine the new curriculum is equal in quality to the old one and we accurately measure student
                learning on a scale of 0 to 100. The true mean score in both groups is 85.
            </LessonText>
            <LessonText name="trial-significance">
                Below, we can simulate up to a million repetitions of this trial. With{' '}
                <Tex>{String.raw`\alpha=0.05`}</Tex>, we expect false positives about 5% of the time. That is, about 5%
                of the time, we’ll incorrectly reject the null hypothesis that the two curricula produce the same mean
                score.
            </LessonText>
            <div className={row}>
                <NumberControl
                    label="Students per trial"
                    {...TRIAL_SIZE}
                    value={students}
                    onChange={(value) => changeSetting('students', value)}
                    presets={[4, 6, 8, 10, 20, 30, 50, 100]}
                />
                <NumberControl
                    label="Score SD in each group"
                    {...TRIAL_SD}
                    value={trialSd}
                    format={(v) => v + (v === 1 ? ' point' : ' points')}
                    onChange={(value) => changeSetting('trialSd', value)}
                />
            </div>
            <LessonText name="trial-false-positive">
                We assign <>{students / 2}</> students to each curriculum. We subtract the mean score under the existing
                curriculum from the mean score under the new one. If our 95% confidence interval for that difference
                excludes zero, we’ve made a <strong>Type I error</strong>. How close does each method get to 5%?
            </LessonText>
            <SamplingControls key={`${students}:${trialSd}`} state={state} update={update} />
            <div>
                <LessonText name="trial-interval-key" className="mb-4 text-sm text-ink-2">
                    Each row shows the same trial twice. The dot is the mean difference and the line is its 95%
                    confidence interval. Red marks a false positive. Arrows mark intervals that extend off the graph.
                    Select a row to compare the two intervals. We round only for display.
                </LessonText>
                {stats && <TrialResults key={`${students}:${state.seed}`} stats={stats} state={state} />}
            </div>
            <LessonText as="h3" name="trial-cutoffs" className="font-bold text-ink">
                Why do the tests disagree?
            </LessonText>
            <LessonText name="trial-assumptions">
                We draw independent scores from the same approximately normal distribution for both groups. Both tests
                use the two groups’ sample variances to estimate the standard error of the difference in means. The only
                difference is how many standard errors we go in each direction to form the interval.
            </LessonText>
            <LessonText name="trial-score-sd">
                Try changing the score SD from 4 points to 2 and repeating the same trials. The differences in means and
                the widths of the intervals are both cut in half. The same intervals still include zero.
            </LessonText>
            <LessonText name="trial-degrees-of-freedom">
                We estimate two means, one for each curriculum. That leaves us with{' '}
                <>
                    {students} − 2 = {students - 2}
                </>{' '}
                degrees of freedom for the two-sample t test.
            </LessonText>
            <LessonText name="trial-tradeoff">
                With few students, the t cutoff gives us wider intervals. More of them include zero, so we get fewer
                false positives. Try increasing the number of students per trial. What happens to the gap between the
                two false positive rates?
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
            label: 'A small randomized trial',
            title: 'Student’s t-distribution can make statistical inference more accurate',
            figure: <SchoolTrial {...props} />,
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
