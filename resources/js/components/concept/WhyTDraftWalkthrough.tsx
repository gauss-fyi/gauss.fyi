import { useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { SampleHistogram, CriticalAreas, HeightIntervals } from '@/components/viz/SamplingPlots';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type Stats } from '@/lib/stats';
import {
    SAMPLE_SIZE,
    MAX_SAMPLES,
    HEIGHT_MEAN,
    HEIGHT_SD,
    summarizeSamples,
    heightIntervals,
    type StudentProps,
} from '@/lib/studentT';
import { SamplingControls, RandomizedTrial } from './WhyTWalkthrough';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-4 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const number = (v: number) => v.toFixed(2);

function SampleExplorer({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { n, count, seed, statistic, step } = state;
    const means = statistic === 0;
    const estimated = statistic === 2;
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
    const normal = heightIntervals(summary, n, normalCut, limits);
    const student = step === 2 ? heightIntervals(summary, n, tCut, limits) : [];
    const span = Math.ceil(
        Math.max(
            ((step === 2 ? 2 + 1.6 * tCut : 5.5) * HEIGHT_SD) / Math.sqrt(n),
            ...[...normal, ...student].map((v) => Math.abs(v.center - HEIGHT_MEAN) + v.half),
        ),
    );
    const series = estimated ? summary.t : summary.z;
    const inside = estimated ? summary.plugIn : summary.known;
    const last = limits ? normal[0].number - 1 : shown - 1;
    const mean = shown ? HEIGHT_MEAN + HEIGHT_SD * values[last * 2] : null;
    const sd = estimated && shown ? HEIGHT_SD * Math.sqrt(summary.variance[last]) : HEIGHT_SD;
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Sample size (n)"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 3, 5, 10, 25, 50, 100]}
                    onChange={(value) => {
                        if (value !== n) update({ n: value, df: value - 1, count: 0 });
                    }}
                />
            </div>
            <SamplingControls key={n} state={state} update={update} onReset={() => setFilter(false)} />
            {step === 1 && (
                <Choices
                    label="What to plot"
                    options={[
                        { key: '0', label: 'Sample means' },
                        { key: '1', label: 'z-scores' },
                        { key: '2', label: 't-scores' },
                    ]}
                    selected={String(statistic)}
                    onSelect={(key) => update({ statistic: Number(key) })}
                />
            )}
            {error ? (
                <div role="alert">{error}</div>
            ) : step !== 1 ? (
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
                            <HeightIntervals
                                intervals={normal}
                                span={span}
                                cutoff={normalCut}
                                method="Normal"
                                count={shown}
                                misses={shown - summary.plugIn}
                            />
                            {step === 2 && (
                                <HeightIntervals
                                    intervals={student}
                                    span={span}
                                    cutoff={tCut}
                                    method="Student’s t"
                                    count={shown}
                                    misses={shown - summary.corrected}
                                />
                            )}
                        </div>
                    </div>
                    <div className={row + ' text-xs tabular-nums'}>
                        <span>
                            {limits ? 'Sample #' + (last + 1) + ' mean' : 'Latest mean'}{' '}
                            {mean === null ? '—' : number(mean) + ' cm'}
                        </span>
                        <span>
                            Sample SD {shown ? number(HEIGHT_SD * Math.sqrt(summary.variance[last])) + ' cm' : '—'}
                        </span>
                        <span>
                            Estimated SE{' '}
                            {shown ? number(HEIGHT_SD * Math.sqrt(summary.variance[last] / n)) + ' cm' : '—'}
                        </span>
                    </div>
                </>
            ) : (
                <>
                    <div className={row + ' text-sm tabular-nums'}>
                        <span>
                            Between the lines{' '}
                            <strong className="text-series-1">{shown ? percent(inside / shown) : '—'}</strong>
                        </span>
                        <span>
                            Outside <strong className="text-bias">{shown ? percent(1 - inside / shown) : '—'}</strong>
                        </span>
                    </div>
                    <SampleHistogram
                        scores={series}
                        comparison={means ? undefined : estimated ? summary.z : summary.t}
                        cutoff={normalCut}
                        n={n}
                        means={means}
                        estimated={estimated}
                    />
                    <div className={row + ' rounded-xl bg-paper-2 px-3 py-2 font-mono text-xs tabular-nums'}>
                        <span>Latest mean {mean !== null ? number(mean) + ' cm' : '—'}</span>
                        <span>
                            {estimated ? 'Sample SD' : 'Population SD'} {estimated && !shown ? '—' : number(sd) + ' cm'}
                        </span>
                        <span>SE {estimated && !shown ? '—' : number(sd / Math.sqrt(n)) + ' cm'}</span>
                        {!means && (
                            <span>
                                {estimated ? 't' : 'z'} = {shown ? number(series[last]) : '—'}
                            </span>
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
    const stats = useStats();
    const samples = stats && <SampleExplorer key={props.state.step + '-' + props.state.n} {...props} stats={stats} />;
    const steps: Step[] = [
        {
            anchor: 'sample-means',
            label: 'Why use t?',
            title: 'Why isn’t the normal distribution good enough?',
            slots: { sampleSize: props.state.n, intervals: samples },
            figure: null,
        },
        {
            anchor: 'estimating-the-standard-error',
            label: 'The standard error',
            title: 'How far is our sample mean from 173 cm?',
            slots: { sampleSize: props.state.n, trueSE: number(HEIGHT_SD / Math.sqrt(props.state.n)), scores: samples },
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
