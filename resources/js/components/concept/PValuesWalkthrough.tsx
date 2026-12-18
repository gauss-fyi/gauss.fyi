import { useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import {
    CAT_WEIGHTS,
    COMPARISON_DRAWS,
    KM,
    MAX_CATS,
    MAX_KM,
    catPopulation,
    oneCatSample,
    type parseCatState,
} from '@/lib/catSampling';
import { randomSeed } from '@/lib/examples';
import { simulatedTails, twoSidedMeanTest } from '@/lib/pValues';
import type { Stats } from '@/lib/stats';
import { studentCurve } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { PopulationEditor } from './CatPopulation';
import { useCatMeans } from './CatPrecision';
import { EstimateSE, SampleStatistics } from './CatUncertainty';
import { LessonText } from './LessonText';
import { Prose } from './Prose';
import { Walkthrough } from './Walkthrough';

type State = Pick<
    ReturnType<typeof parseCatState>,
    'weights' | 'precisionSize' | 'precisionSeed' | 'uncertaintySeed' | 'step'
> & { nullMean: number | null };
interface Props {
    state: State;
    seed: number;
    update: (changes: Partial<State>) => void;
}

// Shift a fraction of each bin one step left so the opening hypothesis is exactly two miles.
const shift = (catPopulation(CAT_WEIGHTS).moments.mean - measurement('us', 'km').source(2)) / KM;
export const village = CAT_WEIGHTS.map((weight, i) => weight * (1 - shift) + (CAT_WEIGHTS[i + 1] ?? 0) * shift);
const row = 'flex flex-wrap items-center justify-center gap-2 text-ink';
const panel = 'flex flex-col items-center gap-3 rounded-2xl bg-paper-2 px-2 py-4 text-ink';
const number = (value: number) => value.toLocaleString('en-US');
const score = (t: number) => String(+t.toFixed(4)).replace('-', '−');

export function PValuesWalkthrough({ state, seed, update }: Props) {
    const distance = measurement(useUnits(), 'km');
    const format = (km: number) => distance.format(km, 4);
    const { weights, precisionSize: n, uncertaintySeed } = state;
    const { mean, sd } = useMemo(() => catPopulation(weights).moments, [weights]);
    const nullMean = state.nullMean ?? mean;
    const sample = useMemo(
        () => (uncertaintySeed < 0 ? undefined : oneCatSample(weights, uncertaintySeed, n)),
        [weights, uncertaintySeed, n],
    );
    const samplePanel = (
        <div className="flex flex-col gap-3">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    min={2}
                    max={MAX_CATS}
                    log
                    step={1}
                    format={compact}
                    value={n}
                    presets={[5, 10, 20, 50, 100, MAX_CATS]}
                    onChange={(precisionSize) => update({ precisionSize })}
                />
            </div>
            <button
                type="button"
                className="btn btn-primary my-1 min-h-12 w-full max-w-60 self-center text-base! font-bold!"
                onClick={() => update({ uncertaintySeed: randomSeed() })}
            >
                Draw sample
            </button>
            <PopulationEditor compact weights={weights} sample={sample} />
            {sample && <SampleStatistics sample={sample} />}
        </div>
    );

    // Keep the observed sample independent of the simulation under the null.
    const model = useCatMeans(
        { ...state, precisionDraws: COMPARISON_DRAWS },
        (seed ^ 0x9e3779b9) >>> 0,
        state.step === 0 && !!sample,
    );
    const { values, draws } = model;
    const { lower, upper, tails } = useMemo(
        () => simulatedTails(values, mean, sample?.average ?? mean),
        [values, mean, sample],
    );
    const ready = model.n === n && model.moments.mean === mean && values.length === draws;
    const proportion = tails.length / draws;
    const dark = usePrefersDark();
    const spread = sd / Math.sqrt(n) || KM / n;
    const pad = Math.max(spread / 4, KM / n);
    const domain: [number, number] = [
        Math.min(lower, mean - 4 * spread, ...values) - pad,
        Math.max(upper, mean + 4 * spread, ...values) + pad,
    ];
    const histogram = (showTails: boolean) => {
        if (!sample) return null;
        if (model.error) return <div role="alert">{model.error}</div>;
        const observed = format(sample.average);
        return (
            <DotPile
                plain
                values={values}
                received={values.length}
                shown={values.length}
                total={draws}
                center={0}
                // Leave room for the cutoff labels without shrinking the second histogram.
                height={showTails ? 328 : 300}
                spread={spread}
                resolution={KM / n}
                domain={domain}
                showLatest={false}
                showTooltip={false}
                redrawKey={String(dark)}
                item={{ one: 'sample mean', many: 'samples' }}
                markers={[{ tone: 'gold', value: mean, label: 'μ = ' + format(mean) }]}
                bands={
                    showTails
                        ? [
                              {
                                  lower,
                                  upper,
                                  lowerLabel: sample.average < mean ? 'x̄ = ' + observed : format(lower),
                                  upperLabel: sample.average >= mean ? 'x̄ = ' + observed : format(upper),
                                  highlightTails: true,
                                  tailValues: tails,
                              },
                          ]
                        : undefined
                }
                unit={distance.symbol}
                digits={4}
                format={distance.format}
                description={
                    showTails
                        ? 'Simulated sample means under the null hypothesis, ' +
                          number(tails.length) +
                          ' in both tails combined'
                        : 'Sampling distribution of the mean for samples of ' +
                          number(n) +
                          ' cats, population mean ' +
                          format(mean)
                }
            />
        );
    };
    const stats = useStats();
    const test =
        stats && sample && state.step === 1
            ? twoSidedMeanTest(stats, sample.average, sample.se, n, nullMean)
            : undefined;
    const steps = [
        {
            anchor: 'null-hypotheses',
            previousAnchor: ['step-1', 'null-hypothesis'],
            label: 'Null hypotheses',
            title: 'The logic of a p-value',
            figure: null,
            slots: {
                population: (
                    <PopulationEditor
                        compact
                        weights={weights}
                        original={village}
                        onChange={(weights) => update({ weights, nullMean: null })}
                    />
                ),
                samplingDistribution: (
                    <div className="flex min-w-0 flex-col gap-3 text-ink">
                        <LessonText as="h3" name="p-sampling-distribution" className="font-bold">
                            Sampling distribution · <>{number(draws)}</> sample means
                        </LessonText>
                        {histogram(false)}
                    </div>
                ),
                populationMean: format(mean),
                sampleSize: number(n),
                sampleMean: sample && format(sample.average),
                sample: samplePanel,
                distribution: histogram(true),
                lower: format(lower),
                upper: format(upper),
                count: (
                    <div className={row + ' rounded-2xl bg-paper-2 p-3 font-mono font-semibold'} aria-live="polite">
                        {ready ? (
                            <>
                                <span className="text-red">
                                    {number(tails.length)} / {number(draws)}
                                </span>
                                <span>= {+(100 * proportion).toFixed(2)}%</span>
                                {tails.length ? (
                                    <span>· p ≈ {proportion.toFixed(4)}</span>
                                ) : (
                                    <LessonText
                                        name="no-extreme-draws"
                                        as="span"
                                        className="font-sans text-sm font-normal"
                                    >
                                        No simulated mean was this extreme. The true probability can still be positive.
                                    </LessonText>
                                )}
                            </>
                        ) : (
                            '…'
                        )}
                        <button
                            type="button"
                            className="btn btn-sm font-sans"
                            onClick={() => update({ precisionSeed: randomSeed() })}
                        >
                            Simulate again
                        </button>
                    </div>
                ),
            },
        },
        {
            anchor: 'calculating-a-p-value',
            previousAnchor: ['step-2', 'step-3', 'the-tails', 'interpretation'],
            label: 'Calculating a p-value',
            title: 'Calculating and interpreting a p-value',
            figure: null,
            slots: {
                sample: samplePanel,
                sampleMean: sample && format(sample.average),
                nullMean: format(nullMean),
                hypothesis: (
                    <div className="flex flex-col gap-3 text-ink">
                        <div className={row}>
                            <NumberControl
                                label="Hypothesized mean"
                                min={0}
                                max={distance.value(MAX_KM)}
                                step={0.01}
                                value={distance.value(nullMean)}
                                onChange={(value) => update({ nullMean: distance.source(value) })}
                                format={() => format(nullMean)}
                            />
                            <button type="button" className="btn btn-sm" onClick={() => update({ nullMean: null })}>
                                Reset mean
                            </button>
                        </div>
                        <div className={row + ' gap-x-8'}>
                            <span>
                                <Tex>{'H_0: \\mu ='}</Tex> {format(nullMean)}
                            </span>
                            <span>
                                <Tex>{'H_a: \\mu \\ne'}</Tex> {format(nullMean)}
                            </span>
                        </div>
                    </div>
                ),
                standardError: sample && <EstimateSE sample={sample} />,
                calculation: !sample ? null : !sample.se ? (
                    <LessonText name="undefined-t">
                        All sampled distances are equal. The estimated standard error is zero, so we can’t calculate a
                        t-statistic. Draw another sample or increase the sample size.
                    </LessonText>
                ) : (
                    test && (
                        <div className={panel}>
                            <Tex>{'t = \\frac{\\bar x - \\mu_0}{s/\\sqrt{n}}'}</Tex>
                            <Tex>
                                {'\\approx \\frac{' +
                                    distance.number(sample.average, 4) +
                                    ' - ' +
                                    distance.number(nullMean, 4) +
                                    '}{' +
                                    distance.number(sample.se, 4) +
                                    '} \\approx ' +
                                    score(test.t)}
                            </Tex>
                        </div>
                    )
                ),
                df: number(n - 1),
                tails: stats && test && <StudentTails stats={stats} df={n - 1} t={test.t} p={test.p} />,
                interpretation: test && (
                    <LessonText name="interpret-p">
                        If the true population mean were <>{format(nullMean)}</>, we’d expect a t-statistic at least as
                        far from zero as ours in{' '}
                        <>{test.p < 0.0001 ? 'less than 0.01%' : 'about ' + +(100 * test.p).toFixed(2) + '%'}</> of
                        repeated samples of <>{number(n)}</> cats, according to this model.
                    </LessonText>
                ),
            },
        },
    ];
    // Reveal the sample-dependent paragraphs only after a draw. The editor keeps the full step.
    const visibleSteps = steps.map((step) => ({
        ...step,
        renderBody: (text: string) => (
            <Prose
                className="flex max-w-2xl flex-col gap-4"
                text={sample ? text : text.replace(/(\{\{\s*sample\s*\}\})[\s\S]*$/, '$1')}
                slots={step.slots}
            />
        ),
    }));
    return <Walkthrough steps={visibleSteps} current={state.step} onChange={(step) => update({ step })} />;
}

export function StudentTails({ stats, df, t, p }: { stats: Stats; df: number; t: number; p: number }) {
    const cutoff = Math.abs(t);
    const edge = Math.max(4, Math.min(8, cutoff * 1.25));
    const curve = studentCurve(stats, df, 0, 1, edge);
    return (
        <div className="flex min-w-0 flex-col gap-3 text-ink">
            <DotPile
                curveOnly
                meanGuide
                curve={curve}
                domain={[-edge, edge]}
                bands={
                    cutoff < edge
                        ? [
                              {
                                  lower: -cutoff,
                                  upper: cutoff,
                                  lowerLabel: score(-cutoff),
                                  upperLabel: score(cutoff),
                                  highlightTails: true,
                              },
                          ]
                        : []
                }
                unit=""
                digits={2}
                format={score}
                description={'Two-sided t test with ' + df + ' degrees of freedom'}
            />
            {cutoff >= edge && (
                <LessonText name="offscale-tails" className="text-sm">
                    Both tails begin beyond the edges of the graph.
                </LessonText>
            )}
            <div className={panel} aria-live="polite">
                <Tex>{'p = P(|T| \\geq ' + score(cutoff) + ')'}</Tex>
                <span className="font-mono font-semibold text-red">
                    {p < 0.0001
                        ? 'p < 0.0001'
                        : 'p ≈ ' + (p / 2).toFixed(5) + ' + ' + (p / 2).toFixed(5) + ' ≈ ' + p.toFixed(4)}
                </span>
            </div>
        </div>
    );
}
