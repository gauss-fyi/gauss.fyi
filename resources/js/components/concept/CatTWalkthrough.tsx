import { useMemo, useState } from 'react';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { WhiskerIntervals } from '@/components/viz/SamplingPlots';
import { cutoffs, StudentPlot } from '@/components/viz/StudentPlot';
import { WhiskerCat } from '@/components/viz/WhiskerCat';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { randomSeed } from '@/lib/examples';
import { type Stats } from '@/lib/stats';
import {
    SAMPLE_SIZE,
    WHISKER_MEAN,
    WHISKER_SD,
    summarizeSamples,
    whiskerIntervals,
    type StudentProps,
} from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

const draws = 10_000;
const pair = 'grid gap-5 @xl:grid-cols-2';
type Samples = ReturnType<typeof summarizeSamples>;

function Scores({ stats, n, samples, zCut }: { stats: Stats; n: number; samples: Samples; zCut: number }) {
    return (
        <>
            <div className={pair}>
                {[false, true].map((isT) => {
                    const outside = draws - (isT ? samples.plugIn : samples.known);
                    return (
                        <div key={String(isT)} className="min-w-0 text-center">
                            <strong className="text-ink">
                                {isT ? 'Estimated standard error' : 'Known standard error'}
                            </strong>
                            <Tex display>
                                {isT
                                    ? 't=\\frac{\\bar x-\\mu}{s/\\sqrt n}'
                                    : 'z=\\frac{\\bar x-\\mu}{\\sigma/\\sqrt n}'}
                            </Tex>
                            <StudentPlot
                                stats={stats}
                                df={n - 1}
                                histogram={isT ? samples.t : samples.z}
                                isT={isT}
                                scoreCutoff={zCut}
                            />
                            <output className="block rounded-xl bg-paper-2 p-2 text-sm">
                                Outside ±1.96{' '}
                                <strong className="font-mono text-red">{((100 * outside) / draws).toFixed(2)}%</strong>
                            </output>
                        </div>
                    );
                })}
            </div>
            <LessonText name="score-key" className="text-sm text-ink-2">
                The orange curves show the standard normal distribution for z and the t-distribution with <>{n - 1}</>{' '}
                <>{n === 2 ? 'degree' : 'degrees'}</> of freedom for t. The percentages include all 10,000 samples, even
                those beyond the ends of the axes.
            </LessonText>
        </>
    );
}

function Coverage({ n, samples, zCut, tCut }: { n: number; samples: Samples; zCut: number; tCut: number }) {
    const [differences, setDifferences] = useState(false);
    const extra = samples.corrected - samples.plugIn;
    const filter: [number, number] | undefined = differences && extra ? [zCut, tCut] : undefined;
    const normal = whiskerIntervals(samples, n, zCut, filter);
    const student = whiskerIntervals(samples, n, tCut, filter);
    const span = 1.1 * Math.max(...student.map(({ center, half }) => Math.abs(center - WHISKER_MEAN) + half));
    return (
        <>
            <div className={pair}>
                <WhiskerIntervals
                    intervals={normal}
                    span={span}
                    cutoff={zCut}
                    method="Normal"
                    count={draws}
                    misses={draws - samples.plugIn}
                />
                <WhiskerIntervals
                    intervals={student}
                    span={span}
                    cutoff={tCut}
                    method="Student’s t"
                    count={draws}
                    misses={draws - samples.corrected}
                />
            </div>
            <LessonText name="interval-key" className="text-sm text-ink-2">
                Each row uses the same sample on both sides. Red intervals miss the population mean. Coverage is the
                percentage of all 10,000 intervals that contain it.
            </LessonText>
            <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!extra}
                    aria-pressed={!!filter}
                    onClick={() => setDifferences(!differences)}
                >
                    {filter ? 'Show latest samples' : 'Show differences'} ({extra.toLocaleString('en-US')})
                </button>
            </div>
        </>
    );
}

function Results({ stats, n, seed, intervals }: { stats: Stats; n: number; seed: number; intervals: boolean }) {
    const { values, received, error } = useDraws({ kind: 'normal-stats', sampleSize: n }, draws, seed);
    const [zCut, tCut] = cutoffs(stats, n - 1);
    const samples = useMemo(
        () => (received === draws ? summarizeSamples(values, draws, n, zCut, tCut) : null),
        [received, values, n, zCut, tCut],
    );
    if (error) return <div role="alert">{error}</div>;
    if (!samples)
        return (
            <div role="status" className="min-h-80">
                Drawing samples…
            </div>
        );
    return intervals ? (
        <Coverage n={n} samples={samples} zCut={zCut} tCut={tCut} />
    ) : (
        <Scores stats={stats} n={n} samples={samples} zCut={zCut} />
    );
}

export function CatTWalkthrough({ state, update }: StudentProps) {
    const { n, seed, step } = state;
    const stats = useStats();
    const length = measurement(useUnits(), 'cm');
    const mean = length.format(WHISKER_MEAN);
    const experiment = (
        <div className="@container flex min-w-0 flex-col gap-4">
            <div className="flex justify-center">
                <NumberControl
                    label="Cats per sample"
                    {...SAMPLE_SIZE}
                    value={n}
                    presets={[2, 5, 10, 20, 50, 100]}
                    onChange={(n) => update({ n })}
                />
            </div>
            {stats && <Results key={n + '-' + seed} stats={stats} n={n} seed={seed} intervals={step === 1} />}
            <div className="flex justify-center">
                <button type="button" className="btn" onClick={() => update({ seed: randomSeed() })}>
                    Draw 10,000 new samples
                </button>
            </div>
        </div>
    );
    return (
        <Walkthrough
            current={step}
            onChange={(step) => update({ step })}
            steps={[
                {
                    label: 'From z to t',
                    title: 'Estimating the standard error changes the distribution',
                    figure: null,
                    slots: {
                        mean,
                        sd: length.format(WHISKER_SD),
                        size: n,
                        cat: (
                            <svg
                                role="img"
                                aria-label={'Cat with a whisker measuring ' + mean}
                                viewBox="0 0 220 120"
                                className="mx-auto w-44"
                            >
                                <WhiskerCat />
                            </svg>
                        ),
                        scores: experiment,
                    },
                },
                {
                    label: 'Confidence intervals',
                    title: 'The choice of critical value affects coverage',
                    figure: null,
                    slots: { mean, intervals: experiment },
                },
            ]}
        />
    );
}
