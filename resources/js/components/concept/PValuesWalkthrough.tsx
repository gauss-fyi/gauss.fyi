import { useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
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
import { type Alternative, alternative, significanceLevels, simulatedTails, twoSidedMeanTest } from '@/lib/pValues';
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
> & { nullMean: number | null; side: Alternative; alpha: string };
interface Props {
    state: State;
    seed: number;
    update: (changes: Partial<State>) => void;
}

// Shift a fraction of each bin one step left so the opening hypothesis is exactly two miles.
const shift = (catPopulation(CAT_WEIGHTS).moments.mean - measurement('us', 'km').source(2)) / KM;
export const village = CAT_WEIGHTS.map((weight, i) => weight * (1 - shift) + (CAT_WEIGHTS[i + 1] ?? 0) * shift);
const primaryButton = 'btn btn-primary my-1 min-h-12 w-full max-w-60 self-center text-base! font-bold!';
const row = 'flex flex-wrap items-center justify-center gap-2 text-ink';
const panel = 'flex flex-col items-center gap-3 rounded-2xl bg-paper-2 px-2 py-4 text-ink';
const number = (value: number) => value.toLocaleString('en-US');
const score = (t: number) => String(+t.toFixed(4)).replace('-', '−');

export function PValuesWalkthrough({ state, seed, update }: Props) {
    const distance = measurement(useUnits(), 'km');
    const format = (km: number) => distance.format(km, 4);
    const { weights, precisionSize: n, uncertaintySeed, side } = state;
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
                    onChange={(precisionSize) => update({ precisionSize, precisionSeed: -1, side: 'two-sided' })}
                />
            </div>
            <button
                type="button"
                className={primaryButton}
                onClick={() => update({ uncertaintySeed: randomSeed(), precisionSeed: -1, side: 'two-sided' })}
            >
                Draw sample
            </button>
            <PopulationEditor compact weights={weights} sample={sample} />
            {sample && <SampleStatistics sample={sample} />}
        </div>
    );

    // Keep the observed sample independent of the simulation under the null.
    const started = state.precisionSeed >= 0 && !!sample;
    const active = state.step === 1 && started;
    const model = useCatMeans({ ...state, precisionDraws: COMPARISON_DRAWS }, (seed ^ 0x9e3779b9) >>> 0, active);
    const { values, draws } = model;
    const reducedMotion = usePrefersReducedMotion();
    const [revealed, setRevealed] = useState(draws);
    const simulate = () => {
        setRevealed(reducedMotion ? draws : 0);
        // The first run tests the sample from step 1. Repeating the experiment replaces both draws.
        update({ precisionSeed: randomSeed(), uncertaintySeed: started ? randomSeed() : uncertaintySeed });
    };
    const filling = active && !reducedMotion && revealed < draws && values.length === draws;
    useEffect(() => {
        if (!filling) return;
        const start = performance.now();
        let frame = requestAnimationFrame(function fill(now) {
            const fraction = Math.min(1, Math.max(0, now - start) / 1000);
            setRevealed(Math.floor(draws * fraction));
            if (fraction < 1) frame = requestAnimationFrame(fill);
        });
        return () => cancelAnimationFrame(frame);
    }, [filling, draws]);
    const shown = Math.min(values.length, reducedMotion ? draws : revealed);
    const { lower, upper, tails } = useMemo(
        () => simulatedTails(values.subarray(0, shown), mean, sample?.average ?? mean, side),
        [values, shown, mean, sample, side],
    );
    const ready = active && model.n === n && model.moments.mean === mean && shown === draws;
    const proportion = tails.length / draws;
    const dark = usePrefersDark();
    const spread = sd / Math.sqrt(n) || KM / n;
    const pad = Math.max(spread / 4, KM / n);
    const domain: [number, number] = [
        Math.min(lower, mean - 4 * spread, ...values) - pad,
        Math.max(upper, mean + 4 * spread, ...values) + pad,
    ];
    const observed = sample && format(sample.average);
    const twoSided = side === 'two-sided';
    const direction = side === 'less' ? 'at or below' : 'at or above';
    const tailDescription = twoSided ? 'in both tails combined' : direction + ' ' + observed;
    const histogram = () => {
        if (!sample) return null;
        if (!started || model.error) {
            return (
                <>
                    {model.error && <div role="alert">{model.error}</div>}
                    <button type="button" className={primaryButton} onClick={simulate}>
                        Simulate {number(draws)} samples
                    </button>
                </>
            );
        }
        const nullValue = format(mean);
        const sampleLabel = 'x̄ = ' + observed;
        const cutoffs = {
            less: { lower: sample.average, upper: domain[1], lowerLabel: sampleLabel },
            greater: { lower: domain[0], upper: sample.average, upperLabel: sampleLabel },
            'two-sided': {
                lower,
                upper,
                lowerLabel: sample.average < mean ? sampleLabel : format(lower),
                upperLabel: sample.average >= mean ? sampleLabel : format(upper),
            },
        };
        return (
            <>
                <DotPile
                    plain
                    values={values}
                    received={values.length}
                    shown={shown}
                    total={draws}
                    center={0}
                    height={328}
                    spread={spread}
                    resolution={KM / n}
                    domain={domain}
                    showLatest={false}
                    showTooltip={false}
                    redrawKey={String(dark)}
                    item={{ one: 'sample mean', many: 'samples' }}
                    markers={[{ tone: 'gold', value: mean, label: 'μ = ' + nullValue }]}
                    bands={[{ ...cutoffs[side], highlightTails: true, tailValues: tails }]}
                    unit={distance.symbol}
                    digits={4}
                    format={distance.format}
                    description={`Simulated sample means under the null hypothesis, ${number(tails.length)} ${tailDescription}`}
                />
                {ready && (
                    <div className="@container flex justify-center [&_[role=radiogroup]]:justify-center @max-2xl:[&_[role=radiogroup]]:flex-col">
                        <Choices
                            label="Alternative hypothesis"
                            options={[
                                { key: 'less', label: `One-sided test (< ${nullValue})` },
                                { key: 'two-sided', label: `Two-sided test (≠ ${nullValue})` },
                                { key: 'greater', label: `One-sided test (> ${nullValue})` },
                            ]}
                            selected={side}
                            onSelect={(value) => update({ side: alternative(value) })}
                        />
                    </div>
                )}
            </>
        );
    };
    const stats = useStats();
    const test =
        stats && sample && state.step === 2
            ? twoSidedMeanTest(stats, sample.average, sample.se, n, nullMean)
            : undefined;
    const alphaPicker = (label: string) => (
        <div
            className={
                row +
                ' font-mono [&_[role=radiogroup]]:justify-center max-sm:[&_[role=radiogroup]]:gap-1 max-sm:[&_button]:px-1.5'
            }
        >
            <Tex>{'\\alpha ='}</Tex>
            <Choices
                label={label}
                selected={state.alpha}
                options={significanceLevels.map((key) => ({ key, label: key }))}
                onSelect={(alpha) => update({ alpha })}
            />
        </div>
    );
    const steps = [
        {
            anchor: 'null-hypotheses',
            previousAnchor: ['step-1', 'null-hypothesis', 'hypothesis-testing'],
            label: 'Hypothesis testing',
            title: 'The logic of a p-value',
            figure: null,
            slots: {
                population: (
                    <PopulationEditor
                        compact
                        weights={weights}
                        original={village}
                        onChange={(weights) =>
                            update({ weights, nullMean: null, precisionSeed: -1, side: 'two-sided' })
                        }
                    />
                ),
                populationMean: format(mean),
                sampleSize: number(n),
                sampleMean: sample && format(sample.average),
                sample: samplePanel,
            },
        },
        {
            anchor: 'sampling-distribution',
            label: 'Sampling distribution',
            title: 'The sampling distribution under the null hypothesis',
            figure: null,
            slots: {
                sample: sample ? null : samplePanel,
                sampleSize: number(n),
                sampleMean: sample && format(sample.average),
                populationMean: format(mean),
                distribution: histogram(),
                criterion: twoSided
                    ? `at least as far from ${format(mean)} as our sample mean of ${observed}, in either direction`
                    : `${direction} our sample mean of ${observed}`,
                comparison: twoSided
                    ? 'at least as far from the mean specified in the null hypothesis as our observed sample mean was'
                    : `${direction} ${observed}`,
                sided: twoSided ? 'two-sided' : 'one-sided',
                extreme: twoSided ? 'at least as extreme as' : direction,
                extremeCount: ready ? <span className="text-red">{number(tails.length)}</span> : '…',
                percentage: ready ? (100 * proportion).toFixed(2) + '%' : '…',
                count: (
                    <div className={row + ' rounded-2xl bg-paper-2 p-3 font-mono font-semibold'} aria-live="polite">
                        {tails.length ? (
                            <span>p ≈ {proportion.toFixed(4)}</span>
                        ) : (
                            <LessonText name="no-extreme-draws" as="span" className="font-sans text-sm font-normal">
                                No simulated mean was this extreme. The true probability can still be positive.
                            </LessonText>
                        )}
                        <button type="button" className="btn btn-sm font-sans" onClick={simulate}>
                            Simulate again
                        </button>
                    </div>
                ),
            },
        },
        {
            anchor: 'calculating-a-p-value',
            previousAnchor: ['step-2', 'step-3', 'the-tails', 'interpretation', 'calculating-p-values'],
            label: 'Calculating p-values',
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
                alpha: alphaPicker('Significance level'),
                decision: test && (
                    <div className={panel}>
                        {alphaPicker('Compare significance levels')}
                        <TestDecision p={test.p} alpha={state.alpha} />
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
    // Keep the full text in the editor, revealing each result only after its action.
    const stopAfter = !sample
        ? /(\{\{\s*sample\s*\}\})[\s\S]*$/
        : state.step === 1 && !ready
          ? /(\{\{\s*distribution\s*\}\})[\s\S]*$/
          : null;
    const visibleSteps = steps.map((step) => ({
        ...step,
        renderBody: (text: string) => (
            <Prose
                className="flex max-w-2xl flex-col gap-4"
                text={stopAfter ? text.replace(stopAfter, '$1') : text}
                slots={step.slots}
            />
        ),
    }));
    return <Walkthrough steps={visibleSteps} current={state.step} onChange={(step) => update({ step })} />;
}

export function TestDecision({ p, alpha }: { p: number; alpha: string }) {
    const threshold = Number(alpha);
    const rounded = p.toFixed(4);
    const probability =
        p < 0.0001
            ? 'less than 0.0001'
            : Number(rounded) === threshold && p !== threshold
              ? (p > threshold ? 'just above ' : 'just below ') + alpha
              : rounded;
    return (
        <div role="status" className="px-3 text-center">
            <LessonText name="test-decision">
                In this case, our p-value is{' '}
                <strong>
                    <>{probability}</>
                </strong>{' '}
                and our significance level is{' '}
                <strong>
                    <>{alpha}</>
                </strong>
                , so we{' '}
                <strong>
                    <>{p <= threshold ? 'reject' : 'fail to reject'}</>
                </strong>{' '}
                the null hypothesis.
            </LessonText>
        </div>
    );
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
