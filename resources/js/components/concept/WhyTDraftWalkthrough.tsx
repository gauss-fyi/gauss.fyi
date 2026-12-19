import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { useMemo, useState } from 'react';
import { Tex } from '@/components/math/Tex';
import { CatTrail } from '@/components/viz/CatTrail';
import { randomSeed } from '@/lib/examples';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { SampleHistogram, CriticalAreas, WhiskerIntervals } from '@/components/viz/SamplingPlots';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type Stats } from '@/lib/stats';
import {
    SAMPLE_SIZE,
    MAX_SAMPLES,
    WHISKER_MEAN,
    WHISKER_SD,
    summarizeSamples,
    whiskerIntervals,
    type StudentProps,
} from '@/lib/studentT';
import { LessonText } from './LessonText';
import { SamplingControls, RandomizedTrial } from './WhyTWalkthrough';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-4 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const number = (v: number) => v.toFixed(2);

const repetitions = 10_000;

type Rejections = { z: number; t: number };

function RejectionRow({ label, z, t }: { label: string } & Rejections) {
    const difference = (rate: number) => {
        const points = parseFloat(percent(rate)) - 5;
        return (points > 0 ? '+' : '') + number(points);
    };
    return (
        <tr className="border-t border-rule">
            <th scope="row" className="py-2 text-left">
                {label}
            </th>
            <td>{percent(z)}</td>
            <td>{difference(z)}</td>
            <td className="border-l border-rule">{percent(t)}</td>
            <td>{difference(t)}</td>
        </tr>
    );
}

function RejectionLog({ runs, theory }: { runs: Rejections[]; theory: number[] }) {
    const total = runs.length * repetitions;
    const z = runs.reduce((sum, run) => sum + run.z, 0);
    const t = runs.reduce((sum, run) => sum + run.t, 0);
    return (
        <table aria-label="Rejection rates by run" className="w-full text-center text-xs tabular-nums @lg:text-sm">
            <caption className="pb-3 text-left">
                <LessonText name="rejection-runs" className="text-base">
                    Click <strong>Simulate again</strong> a few times. Each run adds 10,000 samples. How close does each
                    average get to 5%? Changing the sample size starts a new table.
                </LessonText>
                <LessonText name="rejection-differences" className="mt-2 text-sm">
                    The theory row shows how often we expect to reject the null hypothesis for a normal population with
                    both cutoffs fixed at ±1.96. Differences from 5% are in percentage points.
                </LessonText>
            </caption>
            <thead className="text-ink">
                <tr>
                    <th rowSpan={2} scope="col" className="text-left">
                        Run
                    </th>
                    <th colSpan={2} scope="colgroup" className="py-1">
                        Known SE (<Tex>z</Tex>)
                    </th>
                    <th colSpan={2} scope="colgroup" className="border-l border-rule">
                        Estimated SE (<Tex>t</Tex>)
                    </th>
                </tr>
                <tr>
                    <th scope="col" className="py-1 font-medium">
                        Rejected
                    </th>
                    <th scope="col" className="font-medium">
                        vs. 5%
                    </th>
                    <th scope="col" className="border-l border-rule font-medium">
                        Rejected
                    </th>
                    <th scope="col" className="font-medium">
                        vs. 5%
                    </th>
                </tr>
            </thead>
            <tbody className="bg-paper-2">
                <RejectionRow label="Theory" z={theory[0]} t={theory[1]} />
            </tbody>
            <tbody>
                {runs.map((run, i) => (
                    <RejectionRow key={i} label={String(i + 1)} z={run.z / repetitions} t={run.t / repetitions} />
                ))}
            </tbody>
            <tfoot className="border-t-2 border-ink-3 font-bold text-ink">
                <RejectionRow label="Average" z={z / total} t={t / total} />
            </tfoot>
        </table>
    );
}

function NullSimulation({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { n, seed, count } = state;
    const started = count > 0;
    const [previous, setPrevious] = useState<Rejections[]>([]);
    const distance = measurement(useUnits(), 'km');
    const mean = distance.number(measurement('us', 'km').source(2));
    const [zCut, tCut] = cutoffs(stats, n - 1);
    // Scores are invariant to the village's mean and SD, so we can draw standard normal observations.
    const { values, received, error } = useDraws(
        { kind: 'normal-stats', sampleSize: n },
        started ? repetitions : 0,
        seed,
    );
    const samples = useMemo(
        () => (started && received === repetitions ? summarizeSamples(values, repetitions, n, zCut, tCut) : null),
        [started, values, received, n, zCut, tCut],
    );
    const current = samples && { z: repetitions - samples.known, t: repetitions - samples.plugIn };
    const runs = current ? [...previous, current] : previous;
    return (
        <div className="@container flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 5, 10, 20, 50, 100]}
                    onChange={(value) => {
                        if (value === n) return;
                        setPrevious([]);
                        update({ n: value, df: value - 1 });
                    }}
                />
            </div>
            {error ? (
                <div role="alert">{error}</div>
            ) : samples && current ? (
                <div className="grid gap-5 @xl:grid-cols-2">
                    {[false, true].map((estimated) => {
                        const rejected = estimated ? current.t : current.z;
                        return (
                            <div key={String(estimated)} className="min-w-0 text-center">
                                <strong className="text-ink">
                                    {estimated ? 'Estimated standard error' : 'Known standard error'}
                                </strong>
                                <Tex display>
                                    {String.raw`${estimated ? 't' : 'z'}=\frac{\bar{x}-${mean}}{${estimated ? 's' : '\\sigma'}/\sqrt{${n}}}`}
                                </Tex>
                                <SampleHistogram
                                    scores={estimated ? samples.t : samples.z}
                                    comparison={estimated ? samples.z : samples.t}
                                    cutoff={zCut}
                                    estimated={estimated}
                                />
                                <output className="mt-2 flex flex-wrap items-center justify-center gap-x-2 rounded-xl bg-paper-2 p-2 text-sm">
                                    Rejected <Tex>H_0</Tex>
                                    <strong className="font-mono text-red">{percent(rejected / repetitions)}</strong>
                                    <span className="font-mono text-xs">
                                        {rejected.toLocaleString('en-US')} / 10,000
                                    </span>
                                </output>
                            </div>
                        );
                    })}
                </div>
            ) : (
                started && <div role="status">Drawing samples…</div>
            )}
            <div className={row}>
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={started && !current && !error}
                    onClick={() => {
                        setPrevious(runs);
                        update({ count: repetitions, seed: randomSeed() });
                    }}
                >
                    {started ? 'Simulate again' : 'Simulate 10,000 samples'}
                </button>
                {started && (
                    <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                            setPrevious([]);
                            update({ count: 0 });
                        }}
                    >
                        Reset
                    </button>
                )}
            </div>
            {runs.length > 0 && <RejectionLog runs={runs} theory={tailAreas(stats, n - 1, zCut)} />}
        </div>
    );
}

function SampleExplorer({ state, update, stats }: StudentProps & { stats: Stats }) {
    const length = measurement(useUnits(), 'cm');
    const { n, count, seed, step } = state;
    const [normalCut, tCut] = useMemo(() => cutoffs(stats, n - 1), [stats, n]);
    const target = count === 0 ? 0 : Math.min(MAX_SAMPLES, Math.max(2048, 2 ** Math.ceil(Math.log2(count * 2))));
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, target, seed);
    const shown = Math.min(count, received);
    const summary = useMemo(
        () => summarizeSamples(values, shown, n, normalCut, tCut),
        [values, shown, n, normalCut, tCut],
    );
    const [filter, setFilter] = useState(false);
    const disagreements = summary.corrected - summary.plugIn;
    const limits: [number, number] | undefined = filter && disagreements > 0 ? [normalCut, tCut] : undefined;
    const normal = whiskerIntervals(summary, n, normalCut, limits);
    const student = step === 2 ? whiskerIntervals(summary, n, tCut, limits) : [];
    const span =
        Math.ceil(
            10 *
                Math.max(
                    ((step === 2 ? 2 + 1.6 * tCut : 5.5) * WHISKER_SD) / Math.sqrt(n),
                    ...[...normal, ...student].map((v) => Math.abs(v.center - WHISKER_MEAN) + v.half),
                ),
        ) / 10;
    const last = limits ? normal[0].number - 1 : shown - 1;
    const mean = shown ? WHISKER_MEAN + WHISKER_SD * values[last * 2] : null;
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 3, 5, 10, 25, 50, 100]}
                    onChange={(value) => {
                        if (value !== n) update({ n: value, df: value - 1, count: 0 });
                    }}
                />
            </div>
            <SamplingControls key={n} state={state} update={update} onReset={() => setFilter(false)} />
            {error ? (
                <div role="alert">{error}</div>
            ) : (
                <>
                    {step === 2 && (
                        <div className={row + ' text-sm'}>
                            <span>
                                {disagreements.toLocaleString('en-US')} of {shown.toLocaleString('en-US')} decisions
                                differ
                            </span>
                            <button
                                type="button"
                                disabled={!disagreements}
                                aria-pressed={!!limits}
                                className="btn btn-sm"
                                onClick={() => setFilter(!filter)}
                            >
                                {limits ? 'Show latest samples' : 'Show disagreements'}
                            </button>
                        </div>
                    )}
                    <div className="@container">
                        <div className={step === 2 ? 'grid gap-6 @xl:grid-cols-2' : undefined}>
                            <WhiskerIntervals
                                intervals={normal}
                                span={span}
                                cutoff={normalCut}
                                method="Normal"
                                count={shown}
                                misses={shown - summary.plugIn}
                                longer={summary.tAboveNormal}
                            />
                            {step === 2 && (
                                <WhiskerIntervals
                                    intervals={student}
                                    span={span}
                                    cutoff={tCut}
                                    method="Student’s t"
                                    count={shown}
                                    misses={shown - summary.corrected}
                                    longer={summary.tAboveCritical}
                                />
                            )}
                        </div>
                    </div>
                    <div className={row + ' text-xs tabular-nums'}>
                        <span>
                            {limits ? 'Sample #' + (last + 1) + ' mean' : 'Latest mean'}{' '}
                            {mean === null ? '—' : length.format(mean)}
                        </span>
                        <span>
                            Sample SD {shown ? length.format(WHISKER_SD * Math.sqrt(summary.variance[last])) : '—'}
                        </span>
                        <span>
                            Estimated SE{' '}
                            {shown ? length.format(WHISKER_SD * Math.sqrt(summary.variance[last] / n)) : '—'}
                        </span>
                        {step === 1 && (
                            <>
                                <span>z = {shown ? number(summary.z[last]) : '—'}</span>
                                <span>t = {shown ? number(summary.t[last]) : '—'}</span>
                            </>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

function TailExplorer({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { n, corrected } = state;
    const df = n - 1;
    const [z, t] = cutoffs(stats, df);
    const outside = tailAreas(stats, df, corrected ? t : z)[1];
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Degrees of freedom"
                    min={1}
                    max={SAMPLE_SIZE.max - 1}
                    step={1}
                    log
                    value={df}
                    presets={[1, 4, 9, 19, 49, 99]}
                    onChange={(value) => {
                        if (value !== df) update({ df: value, n: value + 1, count: 0 });
                    }}
                />
            </div>
            <Choices
                label="Critical values"
                options={[
                    { key: '0', label: 'Normal ±' + z.toFixed(3) },
                    { key: '1', label: 't ±' + t.toFixed(3) },
                ]}
                selected={String(corrected)}
                onSelect={(key) => update({ corrected: Number(key) })}
            />
            <CriticalAreas stats={stats} df={df} normalCut={z} tCut={t} corrected={!!corrected} />
            <div className={row + ' text-sm tabular-nums'}>
                <span>
                    <strong className="text-series-1">{percent(1 - outside)}</strong> Do not reject
                </span>
                <span>
                    <strong className="text-bias">5%</strong> Target false positives
                </span>
                <span>
                    <strong className="text-series-2">{percent(Math.max(0, outside - 0.05))}</strong> Extra false
                    positives
                </span>
            </div>
            <div className="text-center font-bold text-ink">Total false positive rate {percent(outside)}</div>
        </div>
    );
}

export function WhyTDraftWalkthrough(props: StudentProps) {
    const length = measurement(useUnits(), 'cm');
    const stats = useStats();
    const distance = measurement(useUnits(), 'km');
    const miles = measurement('us', 'km');
    const center = length.number(WHISKER_MEAN);
    const sd = length.number(WHISKER_SD);
    const samples = stats && <SampleExplorer key={props.state.step + '-' + props.state.n} {...props} stats={stats} />;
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
                sampleSize: props.state.n,
                mean: distance.format(miles.source(2)),
                sd: distance.format(miles.source(0.4)),
                scores: stats && <NullSimulation {...props} stats={stats} />,
            },
            figure: null,
        },
        {
            anchor: 'estimating-the-standard-error',
            label: 'The standard error',
            title: `How far is our sample mean from ${length.format(WHISKER_MEAN)}?`,
            slots: {
                sampleSize: props.state.n,
                trueSE: WHISKER_SD / Math.sqrt(props.state.n),
                scoreEquation: (
                    <Tex display className="overflow-x-auto">
                        {String.raw`z=\frac{\bar{x}-${center}}{${sd}/\sqrt n}\qquad t=\frac{\bar{x}-${center}}{s/\sqrt n}`}
                    </Tex>
                ),
                intervals: samples,
            },
            figure: null,
        },
        {
            anchor: 'the-extra-mistakes',
            label: 'Critical values',
            title: 'How does the t-distribution correct the problem?',
            slots: { tails: stats && <TailExplorer {...props} stats={stats} />, comparison: samples },
            figure: null,
        },
        {
            label: 'A randomized trial',
            title: 'Does the drug work?',
            renderBody: (text) => <RandomizedTrial scenario="drug" {...props} text={text} />,
            figure: null,
        },
    ];
    return <Walkthrough steps={steps} current={props.state.step} onChange={(step) => props.update({ step })} />;
}
