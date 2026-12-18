import { useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { MAX_CATS, meanCurve, middle95, oneCatSample, type parseCatState } from '@/lib/catSampling';
import { randomSeed } from '@/lib/examples';
import { centralNormalCutoff } from '@/lib/normalArea';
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
    const z = stats && centralNormalCutoff(stats, state.level);
    const margin = z === undefined ? undefined : z * sample.se;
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
                standardNormal: <IntervalCurve />,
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
                estimatedCurve: <IntervalCurve sample={sample} />,
                calculation: (
                    <div className="flex min-w-0 flex-col items-center gap-4 text-ink">
                        <NumberControl
                            label="Confidence level (%)"
                            min={1}
                            max={99}
                            value={state.level}
                            presets={[68, 90, 95, 99]}
                            onChange={(level) => update({ level })}
                        />
                        {z !== undefined && margin !== undefined && (
                            <div className="flex w-full flex-col items-center gap-2 rounded-2xl bg-paper-2 px-2 py-4 text-center">
                                <Tex>{String.raw`\bar x \pm z^* \times \widehat{\mathrm{SE}}`}</Tex>
                                <Tex>{String.raw`\approx ${distance.number(sample.average, 4)} \pm ${+z.toFixed(4)} \times ${distance.number(sample.se, 4)}`}</Tex>
                                <Tex>{String.raw`\approx ${distance.number(sample.average, 4)} \pm ${distance.number(margin, 4)}\,\mathrm{${distance.symbol}}`}</Tex>
                            </div>
                        )}
                    </div>
                ),
                level: state.level,
                sampleMean: endpoint(sample.average),
                lowerBound: endpoint(margin === undefined ? undefined : sample.average - margin),
                upperBound: endpoint(margin === undefined ? undefined : sample.average + margin),
            },
        },
    ];
    return <Walkthrough steps={steps} current={state.step} onChange={(step) => update({ step })} />;
}

export function IntervalCurve({ sample }: { sample?: ReturnType<typeof oneCatSample> }) {
    const distance = measurement(useUnits(), 'km');
    const mean = sample?.average ?? 0;
    const spread = sample?.se ?? 1;
    const curve = meanCurve({ mean, sd: sample?.sd ?? 1 }, sample?.values.length ?? 1);
    if (!curve) {
        return (
            <LessonText name="interval-zero-spread" className="rounded-xl bg-paper-2 p-3 text-sm">
                All the sampled distances are equal. The estimated standard error is zero, so the interval collapses to
                a single value. Draw another sample or increase the sample size.
            </LessonText>
        );
    }
    const bands = [3, 2, 1].map((k, i) => ({
        lower: mean - k * spread,
        upper: mean + k * spread,
        label: `±${k} ${sample ? 'SE' : 'SD'} (${[99.73, 95.45, 68.27][i]}%)`,
        halfWidthLabel: sample && k === 1 ? '1 SE = ' + distance.format(spread, 4) : undefined,
    }));
    return (
        <DotPile
            curveOnly
            meanGuide={!sample}
            curve={curve}
            domain={[curve.xs[0], curve.xs[curve.xs.length - 1]]}
            height={sample ? 355 : 300}
            bands={bands}
            markers={sample ? [{ tone: 'gold', value: mean, label: 'x̄ = ' + distance.format(mean, 4) }] : []}
            unit={sample ? distance.symbol : ''}
            digits={3}
            ticks={sample ? undefined : [-3, -2, -1, 0, 1, 2, 3]}
            format={
                sample ? (v, digits) => distance.format(v, Math.max(2, digits)) : (v) => String(v).replace('-', '−')
            }
            description={
                sample
                    ? 'Normal approximation centered on the sample mean of ' + distance.format(mean, 4)
                    : 'Standard normal curve by z-score'
            }
        />
    );
}
