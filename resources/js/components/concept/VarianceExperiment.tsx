import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type FreedomState, MAX_SAMPLE_SIZE, MAX_VARIANCE_SAMPLES } from '@/lib/freedom';
import { fixed } from '@/lib/spread';

import { PopulationMeanControl } from './VarianceExample';

// Moving every draw by the same amount leaves the variance unchanged.
// Reuse the original seeded draws and translate only the observations we display.
const population = { lo: 2, hi: 8, weights: [1] };
const variance = 3;

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

export function VarianceExperiment({ state, update }: Props) {
    const { sampleCount: count } = state;
    const [target, setTarget] = useState(count);
    const reducedMotion = usePrefersReducedMotion();
    const playing = count < target;

    useEffect(() => {
        if (target <= count) return;
        if (reducedMotion || target === count + 1) {
            update({ sampleCount: target });
            return;
        }
        const timer = window.setTimeout(
            () => {
                const batch = Math.ceil(count / 15);
                update({ sampleCount: Math.min(target, count + batch) });
            },
            count < 6 ? 220 : 45,
        );
        return () => window.clearTimeout(timer);
    }, [count, target, reducedMotion, update]);

    const reset = (sampleSize: number) => {
        setTarget(1);
        update({ sampleSize, sampleCount: 1 });
    };

    const controls = (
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
                onClick={() => reset(state.sampleSize)}
            >
                Reset
            </button>
            <span className="col-start-2 row-start-1 text-center font-mono text-sm text-ink-2 @3xl:row-start-2">
                {count.toLocaleString()} {count === 1 ? 'sample' : 'samples'}
            </span>
        </div>
    );

    return (
        <div className="flex flex-col gap-6 sm:gap-8">
            <div className="flex max-w-2xl flex-col gap-3 leading-relaxed text-ink-2">
                <h3 className="text-lg font-semibold text-ink">Showing variance bias with simulation</h3>
                <p>
                    We can prove mathematically that the downward bias is <Tex>1/n</Tex> of the population variance, but
                    first let’s use simulated data to show the bias in action.
                </p>
                <p>In the simulation below, we draw independent observations from a uniform distribution.</p>
                <p>
                    Each dot represents one estimate of the variance. Use the buttons below to add samples to the
                    simulation and observe what happens to the observed miss from the true variance. Change sample sizes
                    and repeat.
                </p>
                {!reducedMotion && <p>Click Play to watch the simulation. It will start slow and speed up.</p>}
                <p>
                    Try increasing the sample size. Drawing more samples makes the bias easier to see. Increasing the
                    number of observations in each sample makes the bias smaller.
                </p>
            </div>
            <VarianceResults state={state} update={update} controls={controls} playing={playing} onSizeChange={reset} />
        </div>
    );
}

function VarianceResults({
    state,
    update,
    controls,
    playing,
    onSizeChange,
}: Props & { controls: ReactNode; playing: boolean; onSizeChange: (size: number) => void }) {
    const { sampleSize: n, sampleCount: count, seed, populationMean } = state;
    const stats = useStats();
    const dark = usePrefersDark();
    // Grow in powers of two and stay one batch ahead without computing a million draws on page load.
    const batch = 2 ** Math.ceil(Math.log2(Math.max(count, 8192)));
    const capacity = Math.min(MAX_VARIANCE_SAMPLES, 2 * batch);
    const run = useDraws({ kind: 'sample-variance', ...population, sampleSize: n }, capacity, seed);
    const ratio = (n - 1) / n;
    const { values, received } = run;
    const prepared = received < count ? 0 : Math.min(batch, received);
    // Recover each SS from the worker’s SS/(n − 1). Both plots use the same running total.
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
        count - 1,
        seed,
    );
    const shift = populationMean - (population.lo + population.hi) / 2;
    const mean = shift + sample.reduce((sum, x) => sum + x, 0) / n;
    const sampleSS = values[count - 1] * (n - 1);
    const populationSS = sampleSS + n * (mean - populationMean) ** 2;
    const averageSS = estimates.cumulativeSS[count] / count;
    const rows = [
        { label: 'SS ÷ n', data: estimates.byN, average: averageSS / n, expected: variance * ratio },
        { label: 'SS ÷ (n − 1)', data: values, average: averageSS / (n - 1), expected: variance },
    ];
    const { domain, spread } = varianceAxis(n);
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
                            <h3 className="text-lg font-semibold text-ink">Correcting the bias</h3>
                            <p>
                                Estimating the population mean from each sample uses up one degree of freedom. We can
                                correct the bias in the sample variance by dividing the sum of squared deviations by the
                                number of degrees of freedom left, <Tex>n - 1</Tex>.
                            </p>
                            <p>
                                The simulation below uses the same samples as the one above. The only difference is that
                                we divide by <Tex>n - 1</Tex> instead of <Tex>n</Tex> to estimate the variance.
                            </p>
                        </div>
                    )}
                    {controls}
                    <div className="flex flex-col gap-3">
                        <VarianceSummary
                            label={row.label}
                            averageSS={averageSS}
                            n={n}
                            average={row.average}
                            expected={row.expected}
                        />
                        <DotPile
                            values={row.data}
                            received={prepared}
                            shown={count}
                            total={Math.max(50, count)}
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
                            description={`${row.label} for ${count} ${count === 1 ? 'sample' : 'samples'} of ${n} observations. Average ${fixed(row.average, 3)}. True population variance 3.`}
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
                                    if (sampleSize !== n) onSizeChange(sampleSize);
                                }}
                            />
                            <details className="rounded-xl bg-paper-2 px-4 py-2 text-sm text-ink-2">
                                <summary className="cursor-pointer tabular-nums">
                                    Sample {count.toLocaleString()} · Mean {fixed(mean, 3)} · Sampling error{' '}
                                    {fixed(mean - populationMean, 3)}
                                </summary>
                                <p className="mt-2 font-mono text-xs leading-relaxed">
                                    {Array.from(sample, (x) => fixed(x + shift, 3)).join(', ')}
                                </p>
                                <p className="mt-2 tabular-nums">
                                    For this sample, the sum of squares is {fixed(populationSS, 3)} around the
                                    population mean and {fixed(sampleSS, 3)} around the sample mean.
                                </p>
                            </details>
                        </div>
                    )}
                    {index === 0 ? (
                        <p className="max-w-2xl leading-relaxed text-ink-2 tabular-nums">
                            With {n} observations per sample, dividing by {n} gives us{' '}
                            <strong className="text-ink">{Number(row.expected.toFixed(3))} on average</strong> over
                            repeated samples. That’s{' '}
                            <strong className="text-bias">{Number((100 / n).toFixed(1))}% below</strong> the population
                            variance.
                        </p>
                    ) : (
                        <p className="max-w-2xl leading-relaxed text-ink-2">
                            Even with small samples, dividing by the degrees of freedom gives us the population variance
                            of 3 on average. As we draw more samples, the observed miss tends toward zero.
                        </p>
                    )}
                </section>
            ))}
            <span className="sr-only" aria-live={playing ? 'off' : 'polite'}>
                {count.toLocaleString()} {count === 1 ? 'sample' : 'samples'}.
                {rows.map(
                    (row) =>
                        ` ${row.label} estimated variance so far: ${fixed(row.average, 3)}. Observed miss from true variance: ${percentMiss(row.average)}.`,
                )}
            </span>
            <table className="w-full text-right text-xs tabular-nums sm:text-sm">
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
                            </th>
                            <td>{fixed(row.data[count - 1], 3)}</td>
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
