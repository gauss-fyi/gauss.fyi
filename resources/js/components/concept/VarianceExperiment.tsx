import { useEffect, useMemo, useState } from 'react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type FreedomState, MAX_SAMPLE_SIZE, MAX_VARIANCE_SAMPLES } from '@/lib/freedom';
import { fixed } from '@/lib/spread';

import { LessonText } from './LessonText';
import { PopulationMeanControl } from './VarianceExample';

// Moving every draw by the same amount leaves the variance unchanged.
// Reuse the original seeded draws and translate only the observations we display.
const population = { lo: 2, hi: 8, weights: [1] };
const variance = 3;

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

function usePlayback({ state, update }: Props, field: 'sampleCount' | 'correctedSampleCount') {
    const count = state[field];
    const [target, setTarget] = useState(count);
    const reducedMotion = usePrefersReducedMotion();
    const playing = count < target;

    useEffect(() => {
        if (target <= count) return;
        if (reducedMotion || target === count + 1) {
            update({ [field]: target });
            return;
        }
        const timer = window.setTimeout(
            () => {
                const batch = Math.ceil(count / 15);
                update({ [field]: Math.min(target, count + batch) });
            },
            count < 6 ? 220 : 45,
        );
        return () => window.clearTimeout(timer);
    }, [count, field, target, reducedMotion, update]);

    const reset = () => {
        setTarget(1);
        update({ [field]: 1 });
    };

    return { count, target, setTarget, playing, reset, reducedMotion };
}

function SampleControls({ count, target, setTarget, playing, reset, reducedMotion }: ReturnType<typeof usePlayback>) {
    return (
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-4 @3xl:grid-cols-[1fr_auto_1fr]">
            <button
                type="button"
                className="btn btn-primary col-start-1 row-start-1 @3xl:min-w-20 justify-self-start whitespace-nowrap"
                disabled={count === MAX_VARIANCE_SAMPLES}
                onClick={() => setTarget(playing ? count : MAX_VARIANCE_SAMPLES)}
            >
                {playing ? 'Pause' : reducedMotion ? 'Show all' : 'Play'}
            </button>
            <div
                role="group"
                aria-label="Add samples"
                className="col-span-3 row-start-2 flex flex-wrap justify-center gap-3 @3xl:col-span-1 @3xl:col-start-2 @3xl:row-start-1"
            >
                {[1, 10, 100, 1_000, 10_000].map((amount) => (
                    <button
                        key={amount}
                        type="button"
                        className="btn"
                        disabled={target === MAX_VARIANCE_SAMPLES}
                        onClick={() => setTarget((current) => Math.min(MAX_VARIANCE_SAMPLES, current + amount))}
                    >
                        Add {amount.toLocaleString()}
                        {amount === 1 ? ' sample' : ''}
                    </button>
                ))}
            </div>
            <button
                type="button"
                className="btn col-start-3 row-start-1 @3xl:min-w-20 justify-self-end"
                onClick={reset}
            >
                Reset
            </button>
            <span className="col-start-2 row-start-1 text-center font-mono text-sm text-ink-2 @3xl:row-start-2">
                {count.toLocaleString()} {count === 1 ? 'sample' : 'samples'}
            </span>
        </div>
    );
}

export function VarianceExperiment(props: Props) {
    const reducedMotion = usePrefersReducedMotion();

    return (
        <div className="flex flex-col gap-6 sm:gap-8">
            <div className="flex max-w-2xl flex-col gap-3 leading-relaxed text-ink-2">
                <LessonText
                    name="variance-experiment-showing-variance-bias-with-simulation"
                    as="h3"
                    className="text-lg font-semibold text-ink"
                >
                    Showing variance bias with simulation
                </LessonText>
                <LessonText name="variance-experiment-we-can-prove-mathematically-that">
                    We can prove mathematically that the downward bias is <Tex>1/n</Tex> of the population variance, but
                    first let’s use simulated data to show the bias in action.
                </LessonText>
                <LessonText name="variance-experiment-in-the-simulation-below-we">
                    In the simulation below, we draw independent observations from a uniform distribution.
                </LessonText>
                <LessonText name="variance-experiment-each-dot-represents-one-estimate">
                    Each dot represents one estimate of the variance. Use the buttons below to add samples to the
                    simulation and observe what happens to the observed miss from the true variance. Change sample sizes
                    and repeat.
                </LessonText>
                {!reducedMotion && (
                    <LessonText name="variance-experiment-click-play-to-watch-the">
                        Click Play to watch the simulation. It will start slow and speed up.
                    </LessonText>
                )}
                <LessonText name="variance-experiment-try-increasing-the-sample-size">
                    Try increasing the sample size. Drawing more samples makes the bias easier to see. Increasing the
                    number of observations in each sample makes the bias smaller.
                </LessonText>
            </div>
            <VarianceResults {...props} />
        </div>
    );
}

function VarianceResults({ state, update }: Props) {
    const { sampleSize: n, sampleCount, correctedSampleCount, seed, populationMean } = state;
    const uncorrected = usePlayback({ state, update }, 'sampleCount');
    const corrected = usePlayback({ state, update }, 'correctedSampleCount');
    const count = Math.max(sampleCount, correctedSampleCount);
    const { domain, spread } = useMemo(() => varianceAxis(n), [n]);
    const stats = useStats();
    const dark = usePrefersDark();
    // Grow in powers of two and stay one batch ahead without computing a million draws on page load.
    const batch = 2 ** Math.ceil(Math.log2(Math.max(count, 8192)));
    const capacity = Math.min(MAX_VARIANCE_SAMPLES, 2 * batch);
    const run = useDraws({ kind: 'sample-variance', ...population, sampleSize: n }, capacity, seed);
    const ratio = (n - 1) / n;
    const { values, received } = run;
    const prepared = received < count ? 0 : Math.min(batch, received);
    // Recover each SS from the worker’s SS/(n − 1). Each plot reads the total at its own count.
    const estimates = useMemo(() => {
        const byN = new Float64Array(prepared);
        const cumulativeSS = new Float64Array(prepared + 1);
        for (let i = 0; i < prepared; i++) {
            const ss = values[i] * (n - 1);
            byN[i] = ss / n;
            cumulativeSS[i + 1] = cumulativeSS[i] + ss;
        }
        return { byN, cumulativeSS };
    }, [values, prepared, n]);

    if (run.error) return <p role="alert">{run.error}</p>;
    if (!stats || count > received)
        return (
            <p className="min-h-[480px]" role="status">
                Generating samples…
            </p>
        );

    const sample = stats.draw_sample(
        population.lo,
        population.hi,
        Float64Array.from(population.weights),
        n,
        sampleCount - 1,
        seed,
    );
    const shift = populationMean - (population.lo + population.hi) / 2;
    const mean = shift + sample.reduce((sum, x) => sum + x, 0) / n;
    const sampleSS = values[sampleCount - 1] * (n - 1);
    const populationSS = sampleSS + n * (mean - populationMean) ** 2;
    const rows = [
        { label: 'SS ÷ n', data: estimates.byN, playback: uncorrected, divisor: n, expected: variance * ratio },
        { label: 'SS ÷ (n − 1)', data: values, playback: corrected, divisor: n - 1, expected: variance },
    ].map((row) => {
        const shown = row.playback.count;
        const averageSS = estimates.cumulativeSS[shown] / shown;
        return { ...row, averageSS, average: averageSS / row.divisor };
    });
    return (
        <>
            {rows.map((row, index) => (
                <section
                    key={row.label}
                    className="@container flex min-w-0 flex-col gap-6 sm:gap-8"
                    aria-label={index === 0 ? 'Uncorrected variance' : 'Corrected variance'}
                >
                    {index === 1 && (
                        <div className="mt-3 flex max-w-2xl flex-col gap-3 leading-relaxed text-ink-2">
                            <LessonText
                                name="variance-experiment-correcting-the-bias"
                                as="h3"
                                className="text-lg font-semibold text-ink"
                            >
                                Correcting the bias
                            </LessonText>
                            <LessonText name="variance-experiment-estimating-the-population-mean-from">
                                Estimating the population mean from each sample uses up one degree of freedom. We can
                                correct the bias in the sample variance by dividing the sum of squared deviations by the
                                number of degrees of freedom left, <Tex>n - 1</Tex>.
                            </LessonText>
                            <LessonText name="variance-experiment-the-simulation-below-uses-the">
                                The simulation below uses the same samples as the one above. The only difference is that
                                we divide by <Tex>n - 1</Tex> instead of <Tex>n</Tex> to estimate the variance.
                            </LessonText>
                        </div>
                    )}
                    <SampleControls {...row.playback} />
                    <div className="flex flex-col gap-3">
                        <VarianceSummary
                            label={row.label}
                            averageSS={row.averageSS}
                            n={n}
                            average={row.average}
                            expected={row.expected}
                        />
                        <DotPile
                            values={row.data}
                            received={prepared}
                            shown={row.playback.count}
                            total={Math.max(50, row.playback.count)}
                            center={0}
                            domain={domain}
                            fixedAxis
                            spread={spread}
                            unit=""
                            digits={2}
                            item={{ one: 'sample', many: 'samples' }}
                            redrawKey={String(dark)}
                            markers={[
                                { value: variance, label: 'Population 3', tone: 'gold' },
                                { value: row.average, label: `Average ${fixed(row.average, 2)}`, tone: 'ink' },
                            ]}
                            description={`${row.label} for ${row.playback.count} ${row.playback.count === 1 ? 'sample' : 'samples'} of ${n} observations. Average ${fixed(row.average, 3)}. True population variance 3.`}
                        />
                    </div>
                    {index === 0 && (
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                                <PopulationMeanControl state={state} update={update} />
                                <span className="text-sm text-ink-2 tabular-nums">
                                    Population range{' '}
                                    <strong className="text-ink">
                                        {population.lo + shift} to {population.hi + shift}
                                    </strong>
                                </span>
                            </div>
                            <NumberControl
                                label="Sample size (n)"
                                value={n}
                                min={2}
                                max={MAX_SAMPLE_SIZE}
                                presets={[2, 3, 5, 10, 25, 50, 100]}
                                onChange={(sampleSize) => {
                                    if (sampleSize === n) return;
                                    uncorrected.setTarget(1);
                                    corrected.setTarget(1);
                                    update({ sampleSize, sampleCount: 1, correctedSampleCount: 1 });
                                }}
                            />
                            <details className="rounded-xl bg-paper-2 px-4 py-2 text-sm text-ink-2">
                                <summary className="cursor-pointer tabular-nums">
                                    Sample {sampleCount.toLocaleString()} · Mean {fixed(mean, 3)} · Sampling error{' '}
                                    {fixed(mean - populationMean, 3)}
                                </summary>
                                <p className="mt-2 font-mono text-xs leading-relaxed">
                                    {Array.from(sample, (x) => fixed(x + shift, 3)).join(', ')}
                                </p>
                                <LessonText
                                    name="variance-experiment-for-this-sample-the-sum"
                                    className="mt-2 tabular-nums"
                                >
                                    For this sample, the sum of squares is <>{fixed(populationSS, 3)}</> around the
                                    population mean and <>{fixed(sampleSS, 3)}</> around the sample mean.
                                </LessonText>
                            </details>
                        </div>
                    )}
                    {index === 0 ? (
                        <LessonText
                            name="variance-experiment-with-observations-per-sample-dividing"
                            className="max-w-2xl leading-relaxed text-ink-2 tabular-nums"
                        >
                            With <>{n}</> observations per sample, dividing by <>{n}</> gives us{' '}
                            <>
                                <strong className="text-ink">{Number(row.expected.toFixed(3))} on average</strong>
                            </>{' '}
                            over repeated samples. That’s{' '}
                            <>
                                <strong className="text-bias">{Number((100 / n).toFixed(1))}% below</strong>
                            </>{' '}
                            the population variance.
                        </LessonText>
                    ) : (
                        <LessonText
                            name="variance-experiment-even-with-small-samples-dividing"
                            className="max-w-2xl leading-relaxed text-ink-2"
                        >
                            Even with small samples, dividing by the degrees of freedom gives us the population variance
                            of 3 on average. As we draw more samples, the observed miss tends toward zero.
                        </LessonText>
                    )}
                    <span className="sr-only" aria-live={row.playback.playing ? 'off' : 'polite'}>
                        {row.playback.count.toLocaleString()} {row.playback.count === 1 ? 'sample' : 'samples'}.
                        {` ${row.label} estimated variance so far: ${fixed(row.average, 3)}. Observed miss from true variance: ${percentMiss(row.average)}.`}
                    </span>
                </section>
            ))}
            <table data-lesson-slot="estimatesTable" className="w-full text-right text-xs tabular-nums sm:text-sm">
                <caption className="sr-only">Variance estimates compared with the population variance of 3</caption>
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="text-left">
                            Estimate
                        </th>
                        <th scope="col">Latest sample</th>
                        <th scope="col">Estimated variance so far</th>
                        <th scope="col">Expected average</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.label} className="border-t border-rule font-mono">
                            <th scope="row" className="py-2 text-left font-sans font-normal whitespace-nowrap">
                                {row.label}
                                <span className="block text-xs text-ink-3">
                                    {row.playback.count.toLocaleString()}{' '}
                                    {row.playback.count === 1 ? 'sample' : 'samples'}
                                </span>
                            </th>
                            <td>{fixed(row.data[row.playback.count - 1], 3)}</td>
                            <td className="font-semibold">{fixed(row.average, 3)}</td>
                            <td>{fixed(row.expected, 3)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}

// For uniform draws the fourth central moment is (9/5)σ⁴, so
// Var(s²) = (σ⁴/n) [9/5 − (n−3)/(n−1)]. SS/n scales both the mean and SD by (n−1)/n.
// Cover both three-SD intervals on one scale, rounded outward to quarter units.
export function varianceAxis(n: number) {
    const spread = variance * Math.sqrt((9 / 5 - (n - 3) / (n - 1)) / n);
    const low = Math.max(0, (variance - 3 * spread) * ((n - 1) / n));
    const high = variance + 3 * spread;
    const domain: [number, number] = [Math.floor(low * 4) / 4, Math.ceil(high * 4) / 4];

    return { domain, spread };
}

function percentMiss(estimate: number) {
    const percent = (100 * (estimate - variance)) / variance;
    const magnitude = Number(Math.abs(percent).toFixed(1));
    if (percent === 0) return '0%';

    return `${magnitude || '<0.1'}% ${percent < 0 ? 'below' : 'above'}`;
}

function VarianceSummary({
    label,
    averageSS,
    n,
    average,
    expected,
}: {
    label: string;
    averageSS: number;
    n: number;
    average: number;
    expected: number;
}) {
    const corrected = expected === variance;

    return (
        <div className="@container">
            <h4 className="sr-only">{label}</h4>
            <div className="grid gap-2 text-sm text-ink-2 @xl:grid-cols-[auto_1fr] @xl:gap-x-4 @3xl:grid-cols-[auto_auto_1fr] @3xl:text-[13px] @5xl:text-sm">
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                    <dt>Average SS</dt>
                    <dd className="text-right font-mono text-ink">{fixed(averageSS, 3)}</dd>
                    <dt>{corrected ? 'n − 1' : 'n'}</dt>
                    <dd className="text-right font-mono text-ink">{corrected ? n - 1 : n}</dd>
                </dl>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-rule pt-2 @xl:border-t-0 @xl:border-l @xl:pt-0 @xl:pl-4">
                    <dt>Estimated variance so far</dt>
                    <dd className="text-right font-mono font-semibold text-ink">{fixed(average, 3)}</dd>
                    <dt>True population variance</dt>
                    <dd className="text-right font-mono text-gold">{fixed(variance, 3)}</dd>
                </dl>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-rule pt-2 @xl:col-span-2 @3xl:col-span-1 @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-4">
                    <dt>Observed miss from true variance (%)</dt>
                    <dd className="text-right font-mono font-semibold text-ink">{percentMiss(average)}</dd>
                    <dt>Expected miss{!corrected && ' (1/n)'}</dt>
                    <dd className="text-right font-mono">{percentMiss(expected)}</dd>
                </dl>
            </div>
        </div>
    );
}
