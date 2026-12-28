import { usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import { compact, NumberControl, NumberPresets } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { MAX_CATS, middle95, oneCatSample, type parseCatState } from '@/lib/catSampling';
import { randomSeed } from '@/lib/examples';
import type { Stats } from '@/lib/stats';
import { studentCurve, studentMeanInterval } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import type { ConceptPageProps } from '@/types/concept';
import { PopulationEditor } from './CatPopulation';
import { CatPrecision, useCatMeans } from './CatPrecision';
import { EstimateSE, SampleStatistics } from './CatUncertainty';
import { IntervalCoverage } from './IntervalCoverage';
import { LessonText } from './LessonText';
import { Prose } from './Prose';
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

const levels = [68, 90, 95, 99];

export function ConfidenceIntervalsWalkthrough({ state, seed, update }: Props) {
    const model = useCatMeans(state, seed, state.step === 0, state.precisionDraws);
    const { values, draws } = model;
    const interval = useMemo(() => (values.length === draws ? middle95(values) : undefined), [values, draws]);
    const distance = measurement(useUnits(), 'km');
    const endpoint = (value?: number) => (value === undefined ? '—' : distance.format(value, 4));
    const n = Math.max(2, state.precisionSize);
    const sampleSizes = {
        presets: [5, 10, 20, 50, 100, MAX_CATS],
        value: n,
        onChange: (precisionSize: number) => update({ precisionSize }),
    };
    const sampleSeed = state.uncertaintySeed < 0 ? seed : state.uncertaintySeed;
    const drawSample = () => update({ uncertaintySeed: randomSeed() });
    const changeLevel = (level: number) => update({ level });
    const sample = useMemo(() => oneCatSample(state.weights, sampleSeed, n), [state.weights, sampleSeed, n]);
    const stats = useStats();
    const reference = useMemo(
        () => (stats && state.step === 2 ? studentReference(stats, n - 1) : undefined),
        [stats, state.step, n],
    );
    const ci =
        stats && state.step === 2 ? studentMeanInterval(stats, sample.average, sample.se, n, state.level) : undefined;
    const criticalValue = ci ? +ci.critical.toFixed(4) : '—';
    const coverage = (population: 'village' | 'normal') =>
        stats &&
        state.step === 1 && (
            <IntervalCoverage
                key={population + '-' + n}
                stats={stats}
                population={population}
                seed={sampleSeed}
                level={state.level}
                levels={levels}
                changeLevel={changeLevel}
                sampleSizes={sampleSizes}
            />
        );
    const samplingDistribution = {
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
    };
    const { topics } = usePage().props as Partial<ConceptPageProps>;
    const hasCltExamples = topics?.some((topic) => topic.slug === 'central-limit-theorem');
    const coverageSlots = {
        intervalCoverage: coverage('village'),
        normalCoverage: (
            <div className="flex min-w-0 flex-col gap-4">
                <LessonText name="interval-coverage-select" className="text-center text-sm text-ink-2">
                    Select an interval to see its calculation and locate its test statistic on the histogram.
                </LessonText>
                {coverage('normal')}
            </div>
        ),
    };
    const steps = [
        samplingDistribution,
        {
            anchor: 'interval-properties',
            previousAnchor: ['repeated-samples', 'step-2'],
            label: 'Interval properties',
            title: 'How often do confidence intervals contain the population mean?',
            figure: null,
            slots: coverageSlots,
            renderBody: (markdown: string) => (
                <Prose
                    text={
                        hasCltExamples
                            ? markdown
                            : markdown.replace(
                                  '/concepts/central-limit-theorem#population-shape',
                                  '/concepts/sampling-distribution/sample-means#normal-approximation',
                              )
                    }
                    slots={coverageSlots}
                />
            ),
        },
        {
            anchor: 'constructing-intervals',
            previousAnchor: ['confidence-intervals', 'interval-width', 'step-3'],
            label: 'Constructing intervals',
            title: 'Using the standard error of a sample to construct confidence intervals',
            figure: null,
            slots: {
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
                                {...sampleSizes}
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={drawSample}>
                                Draw Sample
                            </button>
                        </div>
                        <PopulationEditor compact weights={state.weights} sample={sample} />
                    </div>
                ),
                statistics: <SampleStatistics sample={sample} />,
                standardError: <EstimateSE sample={sample} />,
                studentReference: reference && (
                    <div className="flex min-w-0 flex-col gap-3">
                        <StudentReferenceCurve reference={reference} />
                        <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink-2">
                            Cats per sample
                            <NumberPresets label="Cats per sample for the t curve" {...sampleSizes} />
                        </div>
                    </div>
                ),
                withinTwo: reference?.withinTwo ?? '—',
                confidenceLevel: (
                    <div className="flex justify-center text-ink">
                        <NumberControl
                            label="Confidence level (%)"
                            min={1}
                            max={99}
                            value={state.level}
                            presets={levels}
                            onChange={changeLevel}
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
                        <dl className="mt-1 flex max-w-full flex-wrap justify-center gap-x-8 gap-y-2 border-t border-rule pt-3 text-sm">
                            <div>
                                <dt className="text-ink-2">
                                    <LessonText as="span" name="interval-lower-bound">
                                        Lower bound
                                    </LessonText>
                                </dt>
                                <dd className="font-mono font-semibold whitespace-nowrap">{endpoint(ci.lower)}</dd>
                            </div>
                            <div>
                                <dt className="text-ink-2">
                                    <LessonText as="span" name="interval-upper-bound">
                                        Upper bound
                                    </LessonText>
                                </dt>
                                <dd className="font-mono font-semibold whitespace-nowrap">{endpoint(ci.upper)}</dd>
                            </div>
                        </dl>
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

export function studentReference(stats: Stats, df: number) {
    const cutoffs = [3, 2, 1];
    const cdf = stats.t_cdf_grid(df, cutoffs);
    const percentages = Array.from(cdf, (p) => ((2 * p - 1) * 100).toFixed(2) + '%');
    const bands = cutoffs.map((k, i) => ({
        lower: -k,
        upper: k,
        label: '±' + k + ' SE (' + percentages[i] + ')',
    }));
    return { df, curve: studentCurve(stats, df), bands, withinTwo: percentages[1] };
}

export function StudentReferenceCurve({ reference }: { reference: ReturnType<typeof studentReference> }) {
    return (
        <DotPile
            curveOnly
            meanGuide
            curve={reference.curve}
            domain={[-4, 4]}
            height={300}
            bands={reference.bands}
            unit=""
            digits={0}
            ticks={[-3, -2, -1, 0, 1, 2, 3]}
            format={(v) => String(v).replace('-', '−')}
            description={'Student’s t reference curve with ' + reference.df + ' df'}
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
    const curve = studentCurve(stats, df, mean, se, Math.max(4, critical * 1.2));
    return (
        <DotPile
            curveOnly
            curve={curve}
            domain={[curve.xs[0], curve.xs[curve.xs.length - 1]]}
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
