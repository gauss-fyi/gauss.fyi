import { useEffect, useState } from 'react';
import { Prose } from './Prose';
import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { TCutoffHistogram, cutoffLabel } from '@/components/viz/TCutoffHistogram';
import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { randomSeed } from '@/lib/examples';
import { alternative } from '@/lib/pValues';
import { DistKind, type Stats } from '@/lib/stats';
import { EXAMPLE_SE, TAIL_AREAS, VILLAGE_SAMPLE_SIZE, type StudentProps } from '@/lib/studentT';
import { CUTOFF_DRAWS, type sampleProducts } from '@/lib/tPercentiles';
import { createModuleWorker } from '@/lib/worker';
import workerUrl from '@/workers/tPercentiles.worker?worker&url';

const degrees = [4, 5, 10, VILLAGE_SAMPLE_SIZE - 1, 25, 50, 100];
const tests = [
    { key: 'less', label: 'One-sided (left)' },
    { key: 'two-sided', label: 'Two-sided' },
    { key: 'greater', label: 'One-sided (right)' },
];
const alphaLabel = (area: number) => area.toFixed(area === 0.025 || area === 0.001 ? 3 : 2);
const levels = TAIL_AREAS.map((area) => ({ key: String(area), label: alphaLabel(area) }));
const percent = (p: number) => Number((100 * p).toFixed(3)) + '%';
const row = 'flex flex-wrap items-center justify-center gap-x-2 gap-y-2';
const pill =
    'min-h-8 min-w-8 rounded-full border-2 border-rule bg-card px-2 max-[370px]:px-1 font-mono text-xs text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card';

type Results = ReturnType<typeof sampleProducts>;

function useProducts(n: number, seed: number) {
    const [run, setRun] = useState<{ n: number; seed: number; results?: Results; failed?: boolean }>();
    useEffect(() => {
        const worker = createModuleWorker(workerUrl, 't-percentiles');
        worker.onmessage = ({ data }: MessageEvent<Results>) => {
            setRun({ n, seed, results: data });
            worker.terminate();
        };
        worker.onerror = () => {
            worker.terminate();
            setRun({ n, seed, failed: true });
        };
        worker.postMessage({ n, seed, levels: TAIL_AREAS });
        return () => worker.terminate();
    }, [n, seed]);
    return run?.n === n && run.seed === seed ? run : undefined;
}

export function SimulatedCutoffs({ state, update, stats, text }: StudentProps & { stats?: Stats; text: string }) {
    const { criticalN: n, tailArea: p, side } = state;
    const df = n - 1;
    const distance = measurement(useUnits(), 'km');
    const sigma = EXAMPLE_SE * Math.sqrt(n);
    const run = useProducts(n, state.criticalSeed || state.seed);
    const results = run?.results;
    const data = results?.histograms[side][p];
    const choices = degrees.includes(df) ? degrees : [...degrees, df].sort((a, b) => a - b);
    const quantile = side === 'less' ? p : 1 - p / (side === 'two-sided' ? 2 : 1);
    const student = stats?.quantile_grid(DistKind.StudentT, [df], [quantile])[0];
    const sign = side === 'two-sided' ? '±' : '';
    const pending = run?.failed ? (
        <div role="alert">Couldn’t simulate the samples. Try Simulate again.</div>
    ) : (
        <div role="status" className="grid h-96 place-items-center">
            Simulating samples…
        </div>
    );
    const products = (
        <figure aria-label="Simulated ratios and products" className="@container flex min-w-0 flex-col gap-3">
            <div role="group" aria-label="Degrees of freedom" className={row + ' max-sm:gap-1 max-[370px]:gap-x-0.5'}>
                <span className="text-sm font-semibold text-ink max-sm:w-full max-sm:text-center">
                    Degrees of freedom
                </span>
                {choices.map((value) => (
                    <button
                        type="button"
                        key={value}
                        className={pill}
                        aria-pressed={value === df}
                        onClick={() => update({ criticalN: value + 1 })}
                    >
                        {value}
                    </button>
                ))}
            </div>
            <div className="text-center text-sm tabular-nums">
                {CUTOFF_DRAWS.toLocaleString('en-US')} samples of size {n} · df = {df}
                <div>
                    True SE = {distance.format(EXAMPLE_SE, 4)} · σ ≈ {distance.format(sigma, 3)}
                </div>
            </div>

            {stats && results && data ? (
                <>
                    <SampleRows sigma={sigma} components={results.components} cutoff={data.cutoff} side={side} />
                    <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                        <span className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-sm bg-series-1/80" />
                            Simulated samples
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="h-0.5 w-4 bg-ink" />
                            Theoretical curve
                        </span>
                    </div>
                    <div className="grid gap-3 @min-[35rem]:grid-cols-2">
                        <TCutoffHistogram kind="ratio" stats={stats} df={df} data={results.ratios} />
                        <TCutoffHistogram kind="product" stats={stats} df={df} data={results.products} />
                    </div>
                </>
            ) : (
                pending
            )}
            <div className={row}>
                <button type="button" className="btn btn-sm" onClick={() => update({ criticalSeed: randomSeed() })}>
                    Simulate again
                </button>
            </div>
        </figure>
    );
    const cutoffs = (
        <figure aria-label="Finding the t critical value by simulation" className="flex min-w-0 flex-col gap-3">
            <details className="text-center text-sm">
                <summary className="cursor-pointer font-semibold hover:underline">
                    {tests.find((test) => test.key === side)?.label} · α = {alphaLabel(p)}
                </summary>
                <div className="mt-3 flex flex-col gap-2">
                    <div className="@container flex justify-center @max-md:[&_[role=radiogroup]]:flex-col">
                        <Choices
                            label="Test"
                            options={tests}
                            selected={side}
                            onSelect={(key) => update({ side: alternative(key) })}
                        />
                    </div>
                    <div
                        className={
                            row +
                            ' [&_[role=radiogroup]]:justify-center [&_[role=radio]]:px-2 [&_[role=radio]]:font-mono'
                        }
                    >
                        <Tex>\alpha =</Tex>
                        <Choices
                            label="Significance level"
                            options={levels}
                            selected={String(p)}
                            onSelect={(key) => update({ tailArea: Number(key) })}
                        />
                    </div>
                </div>
            </details>

            {stats && data && student !== undefined ? (
                <>
                    <TCutoffHistogram kind="cutoff" stats={stats} df={df} data={data} side={side} />
                    <output className="flex flex-wrap justify-evenly gap-2 rounded-2xl bg-paper-2 px-2 py-3 text-sm tabular-nums text-ink">
                        <span>
                            Simulated cutoff{' '}
                            <strong className="font-mono">
                                {sign}
                                {cutoffLabel(data.cutoff)}
                            </strong>
                        </span>
                        <span>
                            Exact t cutoff{' '}
                            <strong className="font-mono">
                                {sign}
                                {cutoffLabel(student)}
                            </strong>
                        </span>
                    </output>
                </>
            ) : (
                pending
            )}
        </figure>
    );
    return (
        <Prose className="flex max-w-2xl flex-col gap-4" text={text} slots={{ products, cutoffs, rate: percent(p) }} />
    );
}

function SampleRows({
    sigma,
    components,
    cutoff,
    side,
}: Pick<Results, 'components'> & { sigma: number; cutoff: number; side: StudentProps['state']['side'] }) {
    const distance = measurement(useUnits(), 'km');
    return (
        <div className="@container overflow-x-auto">
            <table
                aria-label="First five simulated samples"
                className="w-full whitespace-nowrap text-right text-[11px] tabular-nums @min-[19rem]:text-xs @min-[24rem]:text-sm [&_th]:font-semibold [&_th]:text-ink [&_td]:py-1.5 [&_th]:py-1.5"
            >
                <thead>
                    <tr>
                        <th scope="col" className="text-left">
                            Sim #
                        </th>
                        <th scope="col">
                            <Tex>z</Tex>
                        </th>
                        <th scope="col">
                            <Tex>\sigma</Tex> <span className="text-[0.85em] font-normal">({distance.symbol})</span>
                        </th>
                        <th scope="col">
                            <Tex>s</Tex> <span className="text-[0.85em] font-normal">({distance.symbol})</span>
                        </th>
                        <th scope="col">
                            <Tex>\sigma/s</Tex>
                        </th>
                        <th scope="col">
                            <Tex>z\times\sigma/s</Tex>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: components.length / 2 }, (_, i) => {
                        const z = components[2 * i];
                        const relativeSD = components[2 * i + 1];
                        const t = z / relativeSD;
                        const extreme =
                            side === 'two-sided' ? Math.abs(t) > cutoff : side === 'less' ? t < cutoff : t > cutoff;
                        return (
                            <tr key={i} className="border-t border-rule">
                                <th scope="row" className="text-left">
                                    {i + 1}
                                </th>
                                <td>{cutoffLabel(z)}</td>
                                <td>{cutoffLabel(distance.value(sigma))}</td>
                                <td>{cutoffLabel(distance.value(sigma * relativeSD))}</td>
                                <td>{cutoffLabel(1 / relativeSD)}</td>
                                <td className={extreme ? 'font-bold text-red' : 'font-bold text-series-1'}>
                                    {cutoffLabel(t)}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
