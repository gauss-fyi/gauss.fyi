import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { Fragment, useMemo, useState } from 'react';
import { Tex } from '@/components/math/Tex';
import { CatTrail } from '@/components/viz/CatTrail';
import { randomSeed } from '@/lib/examples';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { SampleScore, CriticalAreas, WhiskerIntervals } from '@/components/viz/SamplingPlots';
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

const villageMean = measurement('us', 'km').source(2);
const villageSD = measurement('us', 'km').source(0.4);
const cutoff = 1.96;
const rejected = (score: number) => Math.abs(score) > cutoff;

function RejectionLog({
    samples,
    values,
    theory,
}: {
    samples: ReturnType<typeof summarizeSamples>;
    values: Float64Array;
    theory: number[];
}) {
    const distance = measurement(useUnits(), 'km');
    const count = samples.z.length;
    const rejections = [count - samples.known, count - samples.plugIn];
    const indices = Array.from({ length: Math.min(count, 8) }, (_, i) => count - i - 1);
    return (
        <table aria-label="Decisions by sample" className="w-full text-center text-xs tabular-nums @lg:text-sm">
            <caption className="pb-3 text-left">
                <LessonText name="rejection-runs" className="text-base">
                    Click <strong>Draw sample</strong> a few times. Do the two statistics always give us the same
                    decision?
                </LessonText>
                <LessonText name="rejection-differences" className="mt-2 text-sm">
                    The table shows the eight most recent samples. The rejection rates include all samples drawn at this
                    sample size. Differences from 5% are in percentage points (pp).
                </LessonText>
            </caption>
            <thead className="text-ink">
                <tr>
                    <th scope="col" rowSpan={2} className="text-left">
                        #
                    </th>
                    <th scope="col" rowSpan={2}>
                        Mean <span className="block font-normal">({distance.symbol})</span>
                    </th>
                    <th scope="colgroup" colSpan={2} className="border-l border-rule py-1">
                        Known SE
                    </th>
                    <th scope="colgroup" colSpan={2} className="border-l border-rule">
                        Estimated SE
                    </th>
                </tr>
                <tr>
                    <th scope="col" className="border-l border-rule py-1">
                        <Tex>z</Tex>
                    </th>
                    <th scope="col" className="font-medium">
                        Reject?
                    </th>
                    <th scope="col" className="border-l border-rule">
                        <Tex>t</Tex>
                    </th>
                    <th scope="col" className="font-medium">
                        Reject?
                    </th>
                </tr>
            </thead>
            <tbody>
                {indices.map((i) => (
                    <tr key={i} className="border-t border-rule first:bg-paper-2">
                        <th scope="row" className="py-2 text-left">
                            {i + 1}
                        </th>
                        <td>{distance.number(villageMean + villageSD * values[2 * i], 4)}</td>
                        {[samples.z[i], samples.t[i]].map((score, j) => (
                            <Fragment key={j}>
                                <td className="border-l border-rule">{score.toFixed(3)}</td>
                                <td className={rejected(score) ? 'font-bold text-red' : undefined}>
                                    {rejected(score) ? 'Yes' : 'No'}
                                </td>
                            </Fragment>
                        ))}
                    </tr>
                ))}
            </tbody>
            <tfoot className="border-t-2 border-ink-3">
                <tr>
                    <th scope="row" colSpan={2} className="py-2 text-left">
                        Theory
                    </th>
                    {theory.map((rate, i) => (
                        <td key={i} colSpan={2}>
                            {percent(rate)}
                        </td>
                    ))}
                </tr>
                <tr className="border-t border-rule">
                    <th scope="row" colSpan={2} className="py-2 text-left">
                        Observed vs. 5%
                    </th>
                    {rejections.map((total, i) => {
                        const points = 100 * (total / count - 0.05);
                        return (
                            <td key={i} colSpan={2}>
                                {points > 0 ? '+' : ''}
                                {number(points)} pp
                            </td>
                        );
                    })}
                </tr>
                <tr className="border-t border-rule font-bold text-ink">
                    <th scope="row" colSpan={2} className="py-2 text-left">
                        Rejected
                    </th>
                    {rejections.map((total, i) => (
                        <td key={i} colSpan={2}>
                            {total} / {count} <span className="block @lg:inline">({percent(total / count)})</span>
                        </td>
                    ))}
                </tr>
            </tfoot>
        </table>
    );
}

function NullSimulation({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { n, seed, villageDraws } = state;
    const distance = measurement(useUnits(), 'km');
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, villageDraws, seed);
    const count = Math.min(villageDraws, received);
    const samples = useMemo(
        () => summarizeSamples(values, count, n, cutoff, cutoffs(stats, n - 1)[1]),
        [values, count, n, stats],
    );
    const last = count - 1;
    const mean = villageMean + villageSD * values[2 * last];
    const sd = villageSD * Math.sqrt(samples.variance[last]);
    return (
        <div className="@container flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 5, 10, 20, 50, 100]}
                    onChange={(value) => {
                        if (value !== n) update({ n: value, df: value - 1, villageDraws: 0, count: 0 });
                    }}
                />
            </div>
            <div className={row}>
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={villageDraws === MAX_SAMPLES || count < villageDraws}
                    onClick={() => update({ villageDraws: villageDraws + 1, seed: villageDraws ? seed : randomSeed() })}
                >
                    Draw sample
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!villageDraws}
                    onClick={() => update({ villageDraws: 0 })}
                >
                    Reset
                </button>
            </div>
            {error ? (
                <div role="alert">{error}</div>
            ) : count > 0 ? (
                <>
                    <div
                        className={row + ' rounded-xl bg-paper-2 p-3 text-sm tabular-nums text-ink'}
                        aria-live="polite"
                    >
                        <strong>Sample #{count}</strong>
                        <span>
                            Mean <Tex>{String.raw`\bar{x}=`}</Tex> {distance.format(mean, 4)}
                        </span>
                        <span>
                            SD <Tex>s=</Tex> {distance.format(sd, 4)}
                        </span>
                    </div>
                    <div className="grid gap-5 @xl:grid-cols-2">
                        {(['z', 't'] as const).map((statistic) => {
                            const score = samples[statistic][last];
                            const known = statistic === 'z';
                            const se = (known ? villageSD : sd) / Math.sqrt(n);
                            return (
                                <div key={statistic} className="min-w-0 text-center">
                                    <strong className="text-ink">
                                        {known ? 'Known standard error' : 'Estimated standard error'}
                                    </strong>
                                    <Tex display className="text-sm">
                                        {String.raw`${statistic}=\frac{\bar{x}-\mu_0}{${known ? '\\sigma' : 's'}/\sqrt{${n}}}\approx\frac{${distance.number(mean, 4)}-${distance.number(villageMean, 4)}}{${distance.number(se, 4)}}`}
                                    </Tex>
                                    <SampleScore statistic={statistic} score={score} cutoff={cutoff} />
                                    <output
                                        className={
                                            'block rounded-xl bg-paper-2 p-2 text-sm font-semibold ' +
                                            (rejected(score) ? 'text-red' : 'text-ink')
                                        }
                                    >
                                        {rejected(score) ? 'Reject' : 'Do not reject'} <Tex>H_0</Tex>
                                    </output>
                                </div>
                            );
                        })}
                    </div>
                    <RejectionLog samples={samples} values={values} theory={tailAreas(stats, n - 1, cutoff)} />
                </>
            ) : (
                villageDraws > 0 && <div role="status">Drawing sample…</div>
            )}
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
                        if (value !== n) update({ n: value, df: value - 1, villageDraws: 0, count: 0 });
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
                        if (value !== df) update({ df: value, n: value + 1, villageDraws: 0, count: 0 });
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
                mean: distance.format(villageMean),
                sd: distance.format(villageSD),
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
