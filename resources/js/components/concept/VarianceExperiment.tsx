import { useEffect, useMemo, useState } from 'react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { type FreedomState, MAX_SAMPLE_SIZE, MAX_VARIANCE_SAMPLES } from '@/lib/freedom';
import { fixed } from '@/lib/spread';

// One bin gives uniform observations. Var(X) = (8 − 2)² / 12 = 3.
const population = { lo: 2, hi: 8, weights: [1] };
const variance = 3;

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

export function VarianceExperiment({ state, update }: Props) {
    const { sampleSize: n, sampleCount: count, seed } = state;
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
            <VarianceResults key={`${seed}-${n}`} n={n} count={count} seed={seed} />
            <div className="flex max-w-2xl flex-col gap-3 leading-relaxed text-ink-2">
                <p>
                    Either estimate can be too high or too low for a single sample. If we underestimate the variance on
                    average across repeated samples, we say the estimate is biased downward.
                </p>
                <p>
                    We use the same observations to estimate the mean and to measure the spread around it. The sample
                    mean gives us the smallest possible sum of squared deviations. Unless the sample mean is exactly 5,
                    we get a smaller sum than we would using the population mean of 5.
                </p>
                <p>
                    With {n} observations per sample, we have {n - 1} {n === 2 ? 'degree' : 'degrees'} of freedom. The
                    expected sum of squares is <Tex>{String.raw`${n - 1} \times 3 = ${(n - 1) * variance}`}</Tex>.
                    Dividing by {n} gives us {Number(((variance * (n - 1)) / n).toFixed(3))} on average. Dividing by{' '}
                    {n - 1} gives us 3, the population variance.
                </p>
                <p>
                    Adding samples makes the averages more stable. To reduce the bias from dividing by <Tex>n</Tex>, we
                    need more observations in each sample. At this sample size, we underestimate the variance by{' '}
                    {Number((100 / n).toFixed(1))}% on average.
                </p>
            </div>
        </div>
    );
}

function VarianceResults({ n, count, seed }: { n: number; count: number; seed: number }) {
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
    const mean = sample.reduce((sum, x) => sum + x, 0) / n;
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
                    Sample {count.toLocaleString()} · Mean {fixed(mean, 3)} · Sum of squares{' '}
                    {fixed(values[count - 1] * (n - 1), 3)}
                </summary>
                <p className="mt-2 font-mono text-xs leading-relaxed">
                    {Array.from(sample, (x) => fixed(x, 3)).join(', ')}
                </p>
            </details>
            <table className="w-full text-right text-sm tabular-nums">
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
                            <td className="font-semibold">{fixed(row.average, 3)}</td>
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
