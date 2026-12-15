import { memo, useCallback, useEffect, useMemo, useState } from 'react';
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
    MAX_TRIALS,
    TRIAL_SIZE,
    compareTrials,
    SAMPLE_SIZE,
    type StudentProps,
    type TrialScenario,
    studentDefaults,
    summarizeSamples,
} from '@/lib/studentT';
import { LessonText } from './LessonText';
import { Prose } from './Prose';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-3';
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
const fixed = (v: number) => v.toFixed(3);

export function SamplingControls({
    state,
    update,
    onReset,
    mode = 'samples',
}: StudentProps & { onReset?: () => void; mode?: 'samples' | 'experiment' | 'single' }) {
    const trial = mode === 'experiment';
    const limit = trial ? MAX_TRIALS : MAX_SAMPLES;
    const single = mode === 'single';
    const unit = trial ? 'experiment' : 'sample';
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
            () => update({ [key]: Math.min(limit, count + Math.max(1, Math.ceil(count / 16))) }),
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
                    {reduced ? (trial ? 'Run 1,000,000 experiments' : 'Show all') : playing ? 'Pause' : 'Play'}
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
                    {single && count > 0
                        ? 'Next sample'
                        : amount === 1
                          ? `Add 1 ${unit}`
                          : `Add ${amount.toLocaleString('en-US')}`}
                </button>
            ))}
            <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                    change(studentDefaults[key]);
                    onReset?.();
                }}
            >
                Reset
            </button>
            <span className="font-mono text-sm">
                {single && count > 0
                    ? `Sample ${count}`
                    : `${count.toLocaleString('en-US')} ${unit}${count === 1 ? '' : 's'}`}
            </span>
        </div>
    );
}

const trialPresets = [4, 6, 8, 10, 20, 30, 50, 100];
const trialSizes = [...trialPresets, 500, 1000, 10000];

const experimentBatch = 10_000;
const tableAction =
    'rounded-full border-2 border-rule bg-card px-2 py-1 font-semibold text-ink hover:border-ink-3 disabled:opacity-50';
type ResultsBySize = ReadonlyMap<number, number[]>;

const TrialErrorRates = memo(function TrialErrorRates({
    stats,
    students,
    scenario,
    simulated,
    run,
    pending,
}: {
    stats: Stats;
    students: number;
    scenario: TrialScenario;
    simulated: ResultsBySize;
    run: (n: number) => void;
    pending: boolean;
}) {
    const theoretical = useMemo(
        () =>
            trialSizes.map((n) => {
                const df = n - 2;
                // Both cutoffs use the pooled sample SD, so the null statistic follows t for both.
                const rates = cutoffs(stats, df).map((limit) => tailAreas(stats, df, limit)[1]);
                return { n, rates };
            }),
        [stats],
    );
    return (
        <div className="@container mt-2 w-full">
            <table className="w-full text-center text-xs tabular-nums @2xl:text-sm">
                <caption className="pb-3 text-left">
                    <LessonText name="trial-rates-title" as="h3" className="mb-2 text-base font-bold text-ink">
                        How often we make mistakes for different sample sizes
                    </LessonText>
                    <LessonText name="trial-rates-intro" className="text-sm">
                        The below table quantifies precisely how often we would make a mistake in the above experiment.
                        Click Run to simulate 10,000 times.
                    </LessonText>
                </caption>
                <thead className="text-ink">
                    <tr>
                        <th rowSpan={3} scope="col" className="text-left">
                            Total N
                        </th>
                        <th rowSpan={3} scope="col" className="hidden @xl:table-cell">
                            Per group
                        </th>
                        <th colSpan={4} scope="colgroup" className="border-b border-rule py-1">
                            Make wrong inference
                        </th>
                        <th rowSpan={3} scope="col" className="hidden @xl:table-cell">
                            Experiment
                        </th>
                    </tr>
                    <tr>
                        <th colSpan={2} scope="colgroup" className="pt-2">
                            Theoretical
                        </th>
                        <th colSpan={2} scope="colgroup" className="border-l border-rule pt-2">
                            Simulated
                        </th>
                    </tr>
                    <tr>
                        <th scope="col" className="py-2 font-medium">
                            Normal
                        </th>
                        <th scope="col" className="font-medium">
                            Student’s t
                        </th>
                        <th scope="col" className="border-l border-rule font-medium">
                            Normal
                        </th>
                        <th scope="col" className="font-medium">
                            Student’s t
                        </th>
                    </tr>
                </thead>
                {theoretical.map(({ n, rates }) => {
                    const observed = simulated.get(n);
                    const size = n.toLocaleString('en-US');
                    const runButton = (
                        <button
                            type="button"
                            className={tableAction}
                            disabled={pending}
                            aria-label={`Run 10,000 experiments with ${size} ${scenario === 'drug' ? 'patients' : 'students'}`}
                            onClick={() => run(n)}
                        >
                            {pending && students === n ? '…' : 'Run'}
                        </button>
                    );
                    return (
                        <tbody
                            key={n}
                            className={`border-t border-rule ${students === n ? 'bg-paper-2 font-semibold text-ink' : ''}`}
                        >
                            <tr>
                                <th scope="row" className="py-2 text-left font-medium">
                                    {size}
                                </th>
                                <td className="hidden @xl:table-cell">{(n / 2).toLocaleString('en-US')}</td>
                                {rates.map((rate, i) => (
                                    <td key={i} className="w-[20%] @xl:w-[15%]">
                                        {(100 * rate).toFixed(3)}%
                                    </td>
                                ))}
                                {[0, 1].map((i) => (
                                    <td key={i} className={i === 0 ? 'border-l border-rule' : undefined}>
                                        {observed ? (100 * observed[i]).toFixed(2) + '%' : '—'}
                                    </td>
                                ))}
                                <td className="hidden py-1 @xl:table-cell">{runButton}</td>
                            </tr>
                            <tr className="@xl:hidden">
                                <td colSpan={3} />
                                <td colSpan={2} className="border-l border-rule pb-2">
                                    {runButton}
                                </td>
                            </tr>
                        </tbody>
                    );
                })}
            </table>
        </div>
    );
});

function TrialResults({
    state,
    stats,
    scenario,
    onResult,
}: {
    state: StudentProps['state'];
    stats: Stats;
    scenario: TrialScenario;
    onResult: (n: number, rates: number[]) => void;
}) {
    const { students: n, seed, trials } = state;
    // Avoid precomputing millions of scores for a single large experiment.
    const target =
        trials === 0 || n > 100 ? trials : Math.min(MAX_TRIALS, Math.max(2048, 2 ** Math.ceil(Math.log2(trials))));
    const { values, received, error } = useDraws(
        { kind: scenario === 'drug' ? 'normal-stats' : 'score-stats', sampleSize: n / 2 },
        2 * target,
        seed,
    );
    const df = n - 2;
    const limits = useMemo(() => cutoffs(stats, df), [stats, df]);
    const shown = Math.min(Math.floor(received / 2), trials);
    const [results, setResults] = useState<ReturnType<typeof compareTrials>>();
    useEffect(() => {
        setResults((previous) => (shown ? compareTrials(values, shown, n, limits, previous) : undefined));
    }, [values, shown, n, limits]);
    useEffect(() => {
        if (trials === experimentBatch && results?.count === experimentBatch && !error) {
            onResult(
                n,
                results.methods.map(({ errors }) => errors / experimentBatch),
            );
        }
    }, [results, n, trials, error, onResult]);
    if (error) return <div role="alert">{error}</div>;
    if (!shown || !results) {
        return <TrialIntervals scenario={scenario} values={values} {...compareTrials(values, 0, n, limits)} df={df} />;
    }
    if (scenario === 'drug') {
        return <TrialIntervals scenario={scenario} values={values} {...results} df={df} />;
    }
    const extra = results.methods[0].errors - results.methods[1].errors;
    return (
        <>
            <TrialIntervals scenario={scenario} values={values} {...results} df={df} />
            {extra === 0 ? (
                <LessonText name="trial-equal-counts" className="mt-4 text-sm text-ink-2">
                    Both cutoffs produced the same number of false positives.
                </LessonText>
            ) : (
                <LessonText name="trial-count-key" className="mt-4 text-sm text-ink-2">
                    With <>{n}</> students per experiment, the normal cutoff produced{' '}
                    <>{extra.toLocaleString('en-US')}</> more false <>{extra === 1 ? 'positive' : 'positives'}</> than
                    the t cutoff.
                </LessonText>
            )}
        </>
    );
}

function TrialControls({
    state,
    update,
    onReset,
    scenario,
}: StudentProps & { onReset: () => void; scenario: TrialScenario }) {
    const { students } = state;
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <div className={row}>
                <NumberControl
                    label={scenario === 'drug' ? 'Patients per experiment' : 'Students per experiment'}
                    {...TRIAL_SIZE}
                    log
                    value={students}
                    onChange={(value) => {
                        if (value !== students) update({ students: value, trials: studentDefaults.trials });
                    }}
                    presets={trialPresets}
                />
            </div>
            <SamplingControls mode="experiment" key={students} state={state} update={update} onReset={onReset} />
        </div>
    );
}

export function RandomizedTrial({
    text,
    scenario,
    ...props
}: StudentProps & { text: string; scenario: TrialScenario }) {
    const stats = useStats();
    const { students, seed, trials } = props.state;
    const [simulated, setSimulated] = useState<ResultsBySize>(() => new Map());
    const record = useCallback((n: number, rates: number[]) => {
        setSimulated((previous) => new Map(previous).set(n, rates));
    }, []);
    const run = useCallback(
        (n: number) => {
            setSimulated((previous) => {
                const next = new Map(previous);
                next.delete(n);
                return next;
            });
            props.update({ students: n, trials: experimentBatch, seed: (seed + 1) >>> 0 });
        },
        [props.update, seed],
    );
    return (
        <Prose
            text={text}
            wide
            slots={{
                [scenario === 'drug' ? 'patientsPerGroup' : 'studentsPerGroup']: students / 2,
                trialControls: (
                    <TrialControls scenario={scenario} key={seed} {...props} onReset={() => setSimulated(new Map())} />
                ),
                trialResults: stats && (
                    <>
                        <TrialResults
                            scenario={scenario}
                            key={`${students}:${seed}`}
                            stats={stats}
                            state={props.state}
                            onResult={record}
                        />
                        <TrialErrorRates
                            scenario={scenario}
                            stats={stats}
                            students={students}
                            simulated={simulated}
                            run={run}
                            pending={trials === experimentBatch && !simulated.has(students)}
                        />
                    </>
                ),
                degreesOfFreedom: `${students} − 2 = ${students - 2}`,
            }}
        />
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
    const target = count === 0 ? 0 : Math.min(MAX_SAMPLES, Math.max(2048, 2 ** Math.ceil(Math.log2(count * 2))));
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, target, seed);
    const shown = Math.min(count, received);
    const summary = useMemo(
        () => summarizeSamples(values, shown, n, normalCut, tCut),
        [values, shown, n, normalCut, tCut],
    );
    if (error) return <div role="alert">{error}</div>;
    if (shown < count) return <div role="status">Drawing samples…</div>;
    const { variance, z, t, average, absolute, known, plugIn, corrected } = summary;
    const i = count - 1;
    const latest = count ? { mean: values[i * 2], sd: Math.sqrt(variance[i]), se: Math.sqrt(variance[i] / n) } : null;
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
            {step === 1 && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['True variance', 1],
                                ['Average variance', average === null ? '—' : fixed(average)],
                                ['Average absolute error', absolute === null ? '—' : fixed(absolute)],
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
                            ...(average === null
                                ? []
                                : [{ value: average, label: `Average ${format(average)}`, tone: 'ink' as const }]),
                        ]}
                        description={
                            absolute === null
                                ? `No samples of ${n} yet.`
                                : `Sample variances for ${count} samples of ${n}. Average absolute error ${fixed(absolute)}.`
                        }
                    />
                    <LessonText name="t-variance-error" className="text-sm">
                        For each sample we measure how far the variance is from 1, regardless of direction. The average
                        of those distances is the average absolute error.
                    </LessonText>
                </>
            )}
            {step === 2 && latest && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['Sample mean', fixed(latest.mean)],
                                ['Sample variance', fixed(variance[i])],
                                ['Sample SD', fixed(latest.sd)],
                            ]}
                        />
                    </div>
                    <Derivation
                        lines={[
                            String.raw`\text{True SE}&=\frac{1}{\sqrt{${n}}}\approx ${fixed(1 / Math.sqrt(n))}`,
                            String.raw`\text{Estimated SE}&\approx\frac{${fixed(latest.sd)}}{\sqrt{${n}}}\approx ${fixed(latest.se)}`,
                        ]}
                    />
                    <div className={row}>
                        <Readout items={[['Estimated SE ÷ true SE', pct(latest.sd)]]} />
                    </div>
                </>
            )}
            {step === 3 && (
                <>
                    {latest && (
                        <Derivation
                            lines={[
                                String.raw`z&\approx\frac{${fixed(latest.mean)}-0}{${fixed(1 / Math.sqrt(n))}}\approx ${fixed(z[i])}`,
                                String.raw`t&\approx\frac{${fixed(latest.mean)}-0}{${fixed(latest.se)}}\approx ${fixed(t[i])}`,
                            ]}
                        />
                    )}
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
                                ['|z| > 1.96', count ? pct(1 - known / count) : '—'],
                                ['|t| > 1.96', count ? pct(1 - plugIn / count) : '—'],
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
                                        <td>{count ? pct(Number(hits) / count) : '—'}</td>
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
                    onChange={(value) => {
                        if (value !== n) update({ n: value, count: studentDefaults.count });
                    }}
                />
                <span className="font-mono text-sm">df = {n - 1}</span>
            </div>
            {stats &&
                (step === 4 ? (
                    <Multiplier stats={stats} state={state} update={update} />
                ) : (
                    <>
                        <SamplingControls
                            mode={step === 2 ? 'single' : 'samples'}
                            key={`${step}:${n}`}
                            state={state}
                            update={update}
                        />
                        <Samples key={n} stats={stats} state={state} update={update} />
                    </>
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
            label: 'A small experiment',
            title: 'Demonstrating uncertainty in small samples with an experiment',
            renderBody: (text) => <RandomizedTrial scenario="school" {...props} text={text} />,
            figure: null,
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
