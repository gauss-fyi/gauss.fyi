import { useEffect, useMemo, useState } from 'react';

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
    const { sampleSize: n, sampleCount: count, seed, populationMean } = state;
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

    const reset = () => {
        setTarget(1);
        update({ sampleCount: 1 });
    };

    return (
        <div className="flex flex-col gap-5">
            <div className="flex max-w-2xl flex-col gap-3 leading-relaxed text-ink-2">
                <h3 className="text-lg font-semibold text-ink">Sample size and variance bias</h3>
                <p>
                    Let’s draw random samples from a uniform distribution. We can move the population mean, but we’ll
                    keep the population variance at 3.
                </p>
                <PopulationMeanControl state={state} update={update} />
                <p>
                    We draw each observation independently between {populationMean - 3} and {populationMean + 3}. For
                    each sample, we divide the same sum of squares by <Tex>n</Tex> in the first plot and by{' '}
                    <Tex>n - 1</Tex> in the second. Each dot represents one estimate of the variance.
                </p>
                <p>
                    Add a few thousand samples and compare the two averages with 3. Then increase the sample size.
                    Drawing more samples makes the bias easier to see. Increasing the number of observations in each
                    sample makes the bias smaller.
                </p>
            </div>
            <NumberControl
                label="Sample size (n)"
                value={n}
                min={2}
                max={MAX_SAMPLE_SIZE}
                presets={[2, 3, 5, 10, 25, 50, 100]}
                onChange={(sampleSize) => update({ sampleSize })}
            />
            <div className="flex flex-wrap items-center gap-2">
                {[1, 10, 100, 1000].map((amount) => (
                    <button
                        key={amount}
                        type="button"
                        className={amount === 1 ? 'btn btn-primary' : 'btn'}
                        disabled={target === MAX_VARIANCE_SAMPLES}
                        onClick={() => setTarget((current) => Math.min(MAX_VARIANCE_SAMPLES, current + amount))}
                    >
                        Add {amount.toLocaleString()}
                        {amount === 1 ? ' sample' : ''}
                    </button>
                ))}
                <button
                    type="button"
                    className="btn"
                    disabled={count === MAX_VARIANCE_SAMPLES}
                    onClick={() => setTarget(playing ? count : MAX_VARIANCE_SAMPLES)}
                >
                    {playing ? 'Pause' : reducedMotion ? 'Show all' : 'Play'}
                </button>
                <button type="button" className="btn" onClick={reset}>
                    Reset
                </button>
                <span className="font-mono text-sm text-ink-2" aria-live={playing ? 'off' : 'polite'}>
                    {count.toLocaleString()} {count === 1 ? 'sample' : 'samples'}
                </span>
            </div>
            <VarianceResults key={`${seed}-${n}`} n={n} count={count} seed={seed} populationMean={populationMean} />
        </div>
    );
}

function VarianceResults({
    n,
    count,
    seed,
    populationMean,
}: {
    n: number;
    count: number;
    seed: number;
    populationMean: number;
}) {
    const stats = useStats();
    const dark = usePrefersDark();
    const run = useDraws({ kind: 'sample-variance', ...population, sampleSize: n }, MAX_VARIANCE_SAMPLES, seed);
    const ratio = (n - 1) / n;
    const { values, received } = run;
    // The worker returns SS/(n − 1). Rescaling keeps the two estimates paired for every sample.
    const estimates = useMemo(() => {
        const byN = new Float64Array(received);
        const sums = new Float64Array(received + 1);
        let max = 0;
        for (let i = 0; i < received; i++) {
            byN[i] = values[i] * ratio;
            sums[i + 1] = sums[i] + values[i];
            max = Math.max(max, values[i]);
        }
        return { byN, sums, max };
    }, [values, received, ratio]);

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
    const average = estimates.sums[count] / count;
    const rows = [
        { label: 'SS ÷ n', data: estimates.byN, average: average * ratio, expected: variance * ratio },
        { label: 'SS ÷ (n − 1)', data: values, average, expected: variance },
    ];
    const domain: [number, number] = [0, Math.ceil(estimates.max)];
    return (
        <>
            <details className="rounded-xl bg-paper-2 px-4 py-2 text-sm text-ink-2">
                <summary className="cursor-pointer tabular-nums">
                    Sample {count.toLocaleString()} · Mean {fixed(mean, 3)} · Sampling error{' '}
                    {fixed(mean - populationMean, 3)}
                </summary>
                <p className="mt-2 font-mono text-xs leading-relaxed">
                    {Array.from(sample, (x) => fixed(x + shift, 3)).join(', ')}
                </p>
                <p className="mt-2 tabular-nums">
                    For this sample, the sum of squares is {fixed(populationSS, 3)} around the population mean and{' '}
                    {fixed(sampleSS, 3)} around the sample mean.
                </p>
            </details>
            <p className="max-w-2xl leading-relaxed text-ink-2 tabular-nums">
                With {n} observations per sample, dividing by {n} gives us{' '}
                <strong className="text-ink">{Number((variance * ratio).toFixed(3))} on average</strong> over repeated
                samples. That’s <strong className="text-bias">{Number((100 / n).toFixed(1))}% below</strong> the
                population variance. Dividing by {n - 1} gives us 3 on average.
            </p>
            <table className="w-full text-right text-xs tabular-nums sm:text-sm">
                <caption className="sr-only">Variance estimates compared with the population variance of 3</caption>
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="text-left">
                            Estimate
                        </th>
                        <th scope="col">Latest sample</th>
                        <th scope="col">Average so far</th>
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
                            <td className="bg-paper-2 font-semibold">{fixed(row.average, 3)}</td>
                            <td>{fixed(row.expected, 3)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="grid gap-5 lg:grid-cols-2">
                {rows.map((row) => (
                    <section key={row.label} className="min-w-0">
                        <h3 className="mb-2 font-semibold">{row.label}</h3>
                        <DotPile
                            values={row.data}
                            received={received}
                            shown={count}
                            total={Math.max(50, count)}
                            center={0}
                            domain={domain}
                            spread={variance / Math.sqrt(n)}
                            unit=""
                            digits={2}
                            item={{ one: 'sample', many: 'samples' }}
                            redrawKey={String(dark)}
                            markers={[
                                { value: variance, label: 'Population 3', tone: 'gold' },
                                { value: row.average, label: `Average ${fixed(row.average, 2)}`, tone: 'ink' },
                            ]}
                            description={`${row.label} for ${count} samples of ${n} observations. Average ${fixed(row.average, 3)}. Population variance 3.`}
                        />
                    </section>
                ))}
            </div>
        </>
    );
}
