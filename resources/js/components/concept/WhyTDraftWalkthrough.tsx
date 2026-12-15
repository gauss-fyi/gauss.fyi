import { useMemo } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import { SampleHistogram, CriticalAreas } from '@/components/viz/SamplingPlots';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type Stats } from '@/lib/stats';
import {
    DF,
    SAMPLE_SIZE,
    MAX_SAMPLES,
    SCORE_MEAN,
    SCORE_SD,
    summarizeSamples,
    type StudentProps,
} from '@/lib/studentT';
import { SamplingControls, RandomizedTrial } from './WhyTWalkthrough';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-x-4 gap-y-2';
const percent = (v: number) => (100 * v).toFixed(2) + '%';
const number = (v: number) => v.toFixed(2);

function SampleExplorer({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { n, count, seed, statistic, step } = state;
    const means = step === 0;
    const estimated = !means && statistic === 1;
    const [normalCut, tCut] = useMemo(() => cutoffs(stats, n - 1), [stats, n]);
    const target = count === 0 ? 0 : Math.min(MAX_SAMPLES, Math.max(2048, 2 ** Math.ceil(Math.log2(count * 2))));
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, target, seed);
    const shown = Math.min(count, received);
    const summary = useMemo(
        () => summarizeSamples(values, shown, n, normalCut, tCut),
        [values, shown, n, normalCut, tCut],
    );
    const series = estimated ? summary.t : summary.z;
    const inside = estimated ? summary.plugIn : summary.known;
    const last = shown - 1;
    const mean = shown ? SCORE_MEAN + SCORE_SD * values[last * 2] : null;
    const sd = estimated && shown ? SCORE_SD * Math.sqrt(summary.variance[last]) : SCORE_SD;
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
            <SamplingControls key={n} state={state} update={update} />
            {!means && (
                <Choices
                    label="Standard deviation"
                    options={[
                        { key: '0', label: 'Known SD' },
                        { key: '1', label: 'Estimated SD' },
                    ]}
                    selected={String(statistic)}
                    onSelect={(key) => update({ statistic: Number(key) })}
                />
            )}
            {error ? (
                <div role="alert">{error}</div>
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
                        <span>Latest mean {mean !== null ? number(mean) : '—'}</span>
                        <span>
                            {estimated ? 'Sample SD' : 'Population SD'} {estimated && !shown ? '—' : number(sd)}
                        </span>
                        <span>SE {estimated && !shown ? '—' : number(sd / Math.sqrt(n))}</span>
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
    const { df, corrected } = state;
    const [z, t] = cutoffs(stats, df);
    const outside = tailAreas(stats, df, corrected ? t : z)[1];
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={row}>
                <NumberControl
                    label="Degrees of freedom"
                    {...DF}
                    log
                    value={df}
                    presets={[1, 4, 9, 19, 49, 99]}
                    onChange={(value) => update({ df: value })}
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
    const samples = stats && <SampleExplorer key={props.state.step} {...props} stats={stats} />;
    const steps: Step[] = [
        {
            label: 'Sample means',
            title: 'How often will the sample mean fall between the two lines?',
            slots: { sampleSize: props.state.n, means: samples },
            figure: null,
        },
        {
            label: 'Estimating the standard error',
            title: 'What if we estimate the standard error?',
            slots: { scores: samples },
            figure: null,
        },
        {
            label: 'The extra mistakes',
            title: 'Where do the extra mistakes come from?',
            slots: { tails: stats && <TailExplorer {...props} stats={stats} /> },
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
