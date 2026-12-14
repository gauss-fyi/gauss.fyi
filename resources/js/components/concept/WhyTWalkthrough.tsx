import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Derivation } from '@/components/math/Derivation';
import { DotPile } from '@/components/viz/DotPile';
import { IntervalLadder } from '@/components/viz/IntervalLadder';
import { StudentPlot, cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { Readout } from '@/components/viz/chart';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import type { Stats } from '@/lib/stats';
import { MAX_SAMPLES, SAMPLE_SIZE, type StudentProps, studentDefaults, summarizeSamples } from '@/lib/studentT';
import { LessonText } from './LessonText';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-3';
const pct = (fraction: number) => (100 * fraction).toFixed(1) + '%';
const fixed = (v: number) => v.toFixed(3);

function SamplingControls({ state, update }: StudentProps) {
    const { count, step } = state;
    const [playing, setPlaying] = useState(false);
    const reduced = usePrefersReducedMotion();
    useEffect(() => {
        if (!playing) return;
        if (count >= MAX_SAMPLES || reduced) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(
            () => update({ count: Math.min(MAX_SAMPLES, count + Math.ceil(count / 16)) }),
            count < 8 ? 220 : 50,
        );
        return () => window.clearTimeout(timer);
    }, [count, playing, reduced, update]);
    const change = (count: number) => {
        setPlaying(false);
        update({ count: Math.min(count, MAX_SAMPLES) });
    };
    return (
        <div className={row}>
            {step !== 1 && (
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={count === MAX_SAMPLES}
                    onClick={() => (reduced ? change(MAX_SAMPLES) : setPlaying(!playing))}
                >
                    {reduced ? 'Show all' : playing ? 'Pause' : 'Play'}
                </button>
            )}
            {(step === 1 ? [1] : [1, 100, 1000, 10000]).map((amount) => (
                <button
                    type="button"
                    key={amount}
                    className={step === 1 ? 'btn btn-primary' : 'btn btn-sm'}
                    disabled={count === MAX_SAMPLES}
                    onClick={() => change(count + amount)}
                >
                    {step === 1
                        ? 'Next sample'
                        : amount === 1
                          ? 'Add 1 sample'
                          : `Add ${amount.toLocaleString('en-US')}`}
                </button>
            ))}
            <button type="button" className="btn btn-sm" onClick={() => change(1)}>
                Reset
            </button>
            <span className="font-mono text-sm">
                {step === 1
                    ? `Sample ${count}`
                    : `${count.toLocaleString('en-US')} ${count === 1 ? 'sample' : 'samples'}`}
            </span>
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
            {step === 0 && (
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
            {step === 1 && (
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
            {step === 2 && (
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
            {step === 4 && (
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
                (step === 3 ? (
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
        { label: 'Sampling error', title: 'An unbiased variance estimate can still be far off', slots, figure: null },
        { label: 'The standard error', title: 'Estimating the standard error of the mean', slots, figure: null },
        { label: 'From z to t', title: 'Measuring the same difference in standard errors', slots, figure: null },
        { label: 'The multiplier', title: 'Leaving 5% in the two tails', slots, figure: null },
        { label: 'Confidence intervals', title: 'Comparing normal and t confidence intervals', slots, figure: null },
    ];
    return <Walkthrough steps={steps} current={props.state.step} onChange={(step) => props.update({ step })} />;
}
