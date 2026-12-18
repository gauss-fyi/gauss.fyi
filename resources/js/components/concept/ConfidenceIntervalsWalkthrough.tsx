import { useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { MAX_CATS, meanCurve, middle95, oneCatSample, type parseCatState } from '@/lib/catSampling';
import { randomSeed } from '@/lib/examples';
import { DistKind, type Stats } from '@/lib/stats';
import { studentMeanInterval } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { PopulationEditor } from './CatPopulation';
import { CatPrecision, useCatMeans } from './CatPrecision';
import { EstimateSE, SampleStatistics } from './CatUncertainty';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

type State = Pick<
    ReturnType<typeof parseCatState>,
    'weights' | 'precisionSize' | 'precisionSeed' | 'precisionDraws' | 'uncertaintySeed' | 'step'
> & { level: number };
interface Props {
    state: State;
    seed: number;
    update: (changes: Partial<State>) => void;
}

export function ConfidenceIntervalsWalkthrough({ state, seed, update }: Props) {
    const model = useCatMeans(state, seed, state.step === 0, state.precisionDraws);
    const { values, draws } = model;
    const interval = useMemo(() => (values.length === draws ? middle95(values) : undefined), [values, draws]);
    const distance = measurement(useUnits(), 'km');
    const endpoint = (value?: number) => (value === undefined ? '—' : distance.format(value, 4));
    const n = Math.max(2, state.precisionSize);
    const sampleSeed = state.uncertaintySeed < 0 ? seed : state.uncertaintySeed;
    const sample = useMemo(() => oneCatSample(state.weights, sampleSeed, n), [state.weights, sampleSeed, n]);
    const stats = useStats();
    const ci =
        stats && state.step === 1 ? studentMeanInterval(stats, sample.average, sample.se, n, state.level) : undefined;
    const criticalValue = ci ? +ci.critical.toFixed(4) : '—';
    const steps = [
        {
            anchor: 'sampling-distribution',
            previousAnchor: 'step-1',
            label: 'Sampling distribution',
            title: 'How do we get from the sampling distribution to confidence intervals?',
            figure: null,
            slots: {
                drawCount: draws.toLocaleString('en-US'),
                sampleSize: model.size.toLocaleString('en-US'),
                population: (
                    <PopulationEditor compact weights={state.weights} onChange={(weights) => update({ weights })} />
                ),
                samples: <CatPrecision model={model} update={update} coverage="simulated" interval={interval} />,
                sd: endpoint(interval && model.simulatedSD),
                tail95: interval?.tail.toLocaleString('en-US') ?? '—',
                kept95: interval?.kept.toLocaleString('en-US') ?? '—',
                lower95: endpoint(interval?.lower),
                upper95: endpoint(interval?.upper),
                width: endpoint(interval?.width),
                quarterWidth: endpoint(interval && interval.width / 4),
            },
        },
        {
            anchor: 'confidence-intervals',
            previousAnchor: ['repeated-samples', 'step-2', 'interval-width', 'step-3'],
            label: 'Confidence intervals',
            title: 'Using the standard error of a sample to construct confidence intervals',
            figure: null,
            slots: {
                standardNormal: <StandardNormalCurve />,
                sampleSize: n.toLocaleString('en-US'),
                sample: (
                    <div className="flex min-w-0 flex-col gap-4 text-ink">
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <NumberControl
                                label="Cats per sample"
                                min={2}
                                max={MAX_CATS}
                                log
                                step={1}
                                format={compact}
                                presets={[5, 10, 20, 50, 100, MAX_CATS]}
                                value={n}
                                onChange={(precisionSize) => update({ precisionSize })}
                            />
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => update({ uncertaintySeed: randomSeed() })}
                            >
                                Draw Sample
                            </button>
                        </div>
                        <PopulationEditor compact weights={state.weights} sample={sample} />
                    </div>
                ),
                statistics: <SampleStatistics sample={sample} />,
                standardError: <EstimateSE sample={sample} />,
                confidenceLevel: (
                    <div className="flex justify-center text-ink">
                        <NumberControl
                            label="Confidence level (%)"
                            min={1}
                            max={99}
                            value={state.level}
                            presets={[68, 90, 95, 99]}
                            onChange={(level) => update({ level })}
                        />
                    </div>
                ),
                df: n - 1,
                criticalValue,
                estimatedCurve: stats && ci && <StudentIntervalCurve stats={stats} interval={ci} />,
                calculation: ci && (
                    <div className="flex w-full flex-col items-center gap-2 rounded-2xl bg-paper-2 px-2 py-4 text-center text-ink">
                        <Tex>{String.raw`\bar x \pm t^* \times \widehat{\mathrm{SE}}`}</Tex>
                        <Tex>{String.raw`\approx ${distance.number(sample.average, 4)} \pm ${criticalValue} \times ${distance.number(sample.se, 4)}`}</Tex>
                        <Tex>{String.raw`\approx ${distance.number(sample.average, 4)} \pm ${distance.number(ci.margin, 4)}\,\mathrm{${distance.symbol}}`}</Tex>
                    </div>
                ),
                level: state.level,
                sampleMean: endpoint(sample.average),
                lowerBound: endpoint(ci?.lower),
                upperBound: endpoint(ci?.upper),
            },
        },
    ];
    return <Walkthrough steps={steps} current={state.step} onChange={(step) => update({ step })} />;
}

export function StandardNormalCurve() {
    const curve = meanCurve({ mean: 0, sd: 1 }, 1)!;
    return (
        <DotPile
            curveOnly
            meanGuide
            curve={curve}
            domain={[-4, 4]}
            height={300}
            bands={[3, 2, 1].map((k, i) => ({
                lower: -k,
                upper: k,
                label: '±' + k + ' SD (' + [99.73, 95.45, 68.27][i] + '%)',
            }))}
            unit=""
            digits={0}
            ticks={[-3, -2, -1, 0, 1, 2, 3]}
            format={(v) => String(v).replace('-', '−')}
            description="Standard normal curve by z-score"
        />
    );
}

export function StudentIntervalCurve({
    stats,
    interval,
}: {
    stats: Stats;
    interval: ReturnType<typeof studentMeanInterval>;
}) {
    const distance = measurement(useUnits(), 'km');
    const { df, level, mean, se, critical, lower, upper } = interval;
    if (!se) {
        return (
            <LessonText name="interval-zero-spread" className="rounded-xl bg-paper-2 p-3 text-sm">
                All the sampled distances are equal. The estimated standard error is zero, so the interval collapses to
                a single value. Draw another sample or increase the sample size.
            </LessonText>
        );
    }
    // Map t scores back to distances and keep both endpoints visible even at one degree of freedom.
    const edge = Math.max(4, critical * 1.2);
    const scores = Float64Array.from({ length: 401 }, (_, i) => (edge * (i - 200)) / 200);
    const xs = scores.map((score) => mean + score * se);
    const density = stats.pdf_grid(DistKind.StudentT, [df], scores).map((value) => value / se);
    return (
        <DotPile
            curveOnly
            curve={{ mean, sd: se, xs, density }}
            domain={[xs[0], xs[xs.length - 1]]}
            height={325}
            bands={[
                {
                    lower,
                    upper,
                    label: level + '% CI (±' + +critical.toFixed(4) + ' SE)',
                    lowerLabel: distance.format(lower, 4),
                    upperLabel: distance.format(upper, 4),
                },
            ]}
            bracket={{ from: mean, to: mean + se, label: '1 SE = ' + distance.format(se, 4) }}
            markers={[{ tone: 'gold', value: mean, label: 'x̄ = ' + distance.format(mean, 4) }]}
            unit={distance.symbol}
            digits={3}
            format={(v, digits) => distance.format(v, Math.max(2, digits))}
            description={
                'Student’s t curve with ' + df + ' df centered on the sample mean of ' + distance.format(mean, 4)
            }
        />
    );
}
