import { type ReactNode, useDeferredValue, useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import {
    COMPARISON_DRAWS,
    KM,
    MAX_CATS,
    MAX_KM,
    Z99,
    catPopulation,
    meanBand,
    meanCurve,
    standardErrorScale,
    type parseCatState,
} from '@/lib/catSampling';
import { RunningMoments, randomSeed } from '@/lib/examples';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';

type State = ReturnType<typeof parseCatState>;
interface Props {
    update: (changes: Partial<State>) => void;
    model: ReturnType<typeof useCatPrecision>;
    children: ReactNode;
}

const row = 'flex flex-wrap items-center justify-center gap-2';

export function useCatPrecision(state: State, seed: number) {
    const standardError = state.step === 5;
    const size = standardError ? state.precisionSize : state.uncertaintySize;
    const n = useDeferredValue(size);
    const weights = useDeferredValue(state.weights);
    const { moments } = useMemo(() => catPopulation(weights), [weights]);
    const runSeed = state.precisionSeed < 0 ? seed : state.precisionSeed;
    const run = useDraws(
        { kind: 'cat-statistic', weights, sampleSize: n, statistic: 'mean' },
        standardError || state.step === 6 ? COMPARISON_DRAWS : 0,
        runSeed,
    );
    const multiple = standardError ? 1 : state.seHundredths / 100;
    const values = useMemo(() => run.values.subarray(0, run.received), [run.values, run.received]);
    const ranges = useMemo(() => {
        const multiples = standardError ? [1, 2, Z99] : [multiple];
        return multiples.map((z) => ({ z, ...meanBand(moments, n, z, values) }));
    }, [standardError, multiple, moments, n, values]);
    return { n, size, moments, values, ranges, standardError, error: run.error };
}

export function CatPrecision({ update, model, children }: Props) {
    const { n, size, moments, values, ranges, standardError, error } = model;
    const distance = measurement(useUnits(), 'km');
    const dark = usePrefersDark();
    const band = ranges[0];
    const multiple = band.z;
    const scale = useMemo(
        () => (standardError && moments.sd > 0 ? standardErrorScale(moments, n) : undefined),
        [standardError, moments, n],
    );
    const curve = useMemo(
        () =>
            scale
                ? meanCurve(moments, n)
                : meanCurve(moments, n, Math.min(moments.mean, ...values), Math.max(moments.mean, ...values)),
        [scale, moments, n, values],
    );
    const domain: [number, number] =
        scale?.domain ?? (curve ? [curve.xs[0], curve.xs[curve.xs.length - 1]] : [0, MAX_KM]);
    const sd = useMemo(() => new RunningMoments().of(values, values.length)?.sd, [values]);
    const bands = standardError
        ? curve && [
              { ...ranges[2], label: `±${Z99} SE (≈99%)` },
              { ...ranges[1], label: '±2 SE (≈95%)' },
              { ...band, label: '±1 SE (≈68%)', halfWidthLabel: '1 SE = ' + distance.format(band.se, 4) },
          ]
        : [band];

    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={row + ' max-[25rem]:[&_[role=group]_button]:px-1'}>
                <NumberControl
                    label="Cats per sample"
                    min={1}
                    max={MAX_CATS}
                    format={compact}
                    log
                    value={size}
                    presets={[1, 5, 10, 20, 50, 100, MAX_CATS]}
                    onChange={(v) => update(standardError ? { precisionSize: v } : { uncertaintySize: v })}
                />
                <button type="button" className="btn btn-sm" onClick={() => update({ precisionSeed: randomSeed() })}>
                    Redraw
                </button>
            </div>
            {!standardError && (
                <div className={row}>
                    <NumberControl
                        label="Standard errors"
                        min={0}
                        max={3}
                        step={0.01}
                        value={multiple}
                        presets={[1, 1.96, 2, 3]}
                        onChange={(v) => update({ seHundredths: Math.round(v * 100) })}
                    />
                </div>
            )}
            {error && <div role="alert">{error}</div>}
            <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-1 font-mono text-sm">
                    <strong>n = {compact(n)}</strong>
                    <span className="text-xs text-ink-2">{values.length.toLocaleString('en-US')} samples</span>
                </div>
                <DotPile
                    values={values}
                    received={values.length}
                    total={scale ? COMPARISON_DRAWS : Math.max(1, values.length)}
                    shown={values.length}
                    height={standardError ? 345 : 300}
                    showLatest={!standardError}
                    showTooltip={!standardError}
                    center={0}
                    domain={domain}
                    densityScale={scale}
                    resolution={KM / n}
                    curve={curve}
                    bands={bands}
                    markers={[{ tone: 'gold', value: moments.mean, label: 'μ = ' + distance.format(moments.mean, 4) }]}
                    unit={distance.symbol}
                    digits={3}
                    format={(v, digits) => distance.format(v, Math.max(2, digits))}
                    item={{ one: 'sample mean', many: 'samples' }}
                    redrawKey={String(dark)}
                    description={
                        `Sample means for ${n} cats, population mean ${distance.format(moments.mean, 4)}` +
                        (standardError && curve
                            ? ', approximate normal curve coverage'
                            : standardError
                              ? ''
                              : `, shaded within ${multiple} SE of the population mean`)
                    }
                />
                <div className="flex flex-col gap-2 rounded-2xl bg-paper-2 p-3 text-center text-sm">
                    {standardError ? (
                        <div className={row + ' gap-x-5 text-ink-2'}>
                            <span>
                                <LessonText as="span" name="cat-precision-sd">
                                    SD of sample means
                                </LessonText>{' '}
                                <strong className="font-mono whitespace-nowrap text-ink">
                                    {sd === undefined ? '—' : distance.format(sd, 4)}
                                </strong>
                            </span>
                            <span>
                                SE = σ/√{n} ={' '}
                                <strong className="font-mono whitespace-nowrap text-ink">
                                    {distance.format(band.se, 4)}
                                </strong>
                            </span>
                        </div>
                    ) : (
                        <>
                            <div className="font-mono">
                                μ ± {multiple} SE · {distance.format(band.lower, 4)} to {distance.format(band.upper, 4)}
                            </div>
                            <Percentages
                                observed={values.length ? band.inside / values.length : undefined}
                                multiple={multiple}
                                hasSpread={band.se > 0}
                            />
                        </>
                    )}
                </div>
            </div>
            {children}
        </div>
    );
}

function Percentages({
    observed,
    multiple,
    hasSpread,
}: {
    observed: number | undefined;
    multiple: number;
    hasSpread: boolean;
}) {
    const stats = useStats();
    const cdf = hasSpread && stats?.normal_cdf_grid(new Float64Array([-multiple, multiple]));
    const normal = cdf ? cdf[1] - cdf[0] : undefined;
    const pct = (p: number | undefined) => (p === undefined ? '—' : (100 * p).toFixed(2) + '%');
    return (
        <table className="mx-auto w-full max-w-md text-right text-xs sm:text-sm">
            <thead className="text-ink-2">
                <tr>
                    <th />
                    <th scope="col">
                        <LessonText as="span" name="cat-band-inside">
                            Inside
                        </LessonText>
                    </th>
                    <th scope="col">
                        <LessonText as="span" name="cat-band-outside">
                            Outside
                        </LessonText>
                    </th>
                </tr>
            </thead>
            <tbody className="font-mono">
                <tr>
                    <th scope="row" className="text-left font-sans text-series-1">
                        <LessonText as="span" name="cat-band-draws">
                            Sample means
                        </LessonText>
                    </th>
                    <td>{pct(observed)}</td>
                    <td>{pct(observed === undefined ? undefined : 1 - observed)}</td>
                </tr>
                <tr>
                    <th scope="row" className="text-left font-sans text-series-2">
                        <LessonText as="span" name="cat-band-normal">
                            Normal curve
                        </LessonText>
                    </th>
                    <td>{pct(normal)}</td>
                    <td>{pct(normal === undefined ? undefined : 1 - normal)}</td>
                </tr>
            </tbody>
        </table>
    );
}

export function CatCoverage({ model }: Pick<Props, 'model'>) {
    const { values, ranges, n } = model;
    const stats = useStats();
    const count = values.length;
    const rows = ranges.map(({ z, inside, se }) => {
        const cdf = se > 0 && stats?.normal_cdf_grid(new Float64Array([-z, z]));
        const expected = cdf ? 100 * (cdf[1] - cdf[0]) : undefined;
        const observed = count ? (100 * inside) / count : undefined;
        const gap = observed !== undefined && expected !== undefined ? +(observed - expected).toFixed(2) : undefined;
        return { z, inside, expected, observed, gap };
    });
    const extent = Math.max(1, ...rows.map(({ gap }) => Math.ceil(Math.abs(gap ?? 0))));
    const percent = (v?: number) => (v === undefined ? '—' : v.toFixed(2) + '%');
    return (
        <figure className="@container min-w-0 text-ink">
            <figcaption className="mb-3 flex flex-wrap justify-between gap-1 font-mono text-xs text-ink-2">
                <span>n = {compact(n)}</span>
                <span>{count.toLocaleString('en-US')} samples</span>
            </figcaption>
            <table className="w-full text-right text-[11px] @min-[22rem]:text-sm">
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="text-left">
                            Range
                        </th>
                        <th scope="col" className="hidden @min-[29rem]:table-cell">
                            Means inside
                        </th>
                        <th scope="col">Observed</th>
                        <th scope="col">Normal</th>
                        <th scope="col">Difference</th>
                    </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                    {rows.map(({ z, inside, observed, expected, gap }) => (
                        <tr key={z} className="border-t border-rule">
                            <th scope="row" className="py-3 text-left">
                                ±{z} SE
                            </th>
                            <td className="hidden @min-[29rem]:table-cell">
                                {count ? inside.toLocaleString('en-US') : '—'}
                            </td>
                            <td className="font-semibold text-series-1">
                                {percent(observed)}
                                <span className="block font-normal text-ink-2 @min-[29rem]:hidden">
                                    {count ? inside.toLocaleString('en-US') : '—'}
                                </span>
                            </td>
                            <td>{percent(expected)}</td>
                            <td>
                                <div className="flex items-center justify-end gap-2">
                                    {gap !== undefined && (
                                        <span
                                            aria-hidden="true"
                                            className="relative hidden h-3 w-20 rounded-sm bg-paper-2 @min-[36rem]:block"
                                        >
                                            <span className="absolute inset-y-0 left-1/2 border-l border-ink-2" />
                                            <span
                                                className="absolute inset-y-0 bg-series-1"
                                                style={{
                                                    left: 50 + (50 * Math.min(0, gap)) / extent + '%',
                                                    width: (50 * Math.abs(gap)) / extent + '%',
                                                }}
                                            />
                                        </span>
                                    )}
                                    <span className="whitespace-nowrap @min-[36rem]:min-w-[9ch]">
                                        {gap === undefined ? '—' : (gap > 0 ? '+' : '') + gap.toFixed(2) + ' pp'}
                                    </span>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="mt-1 text-right text-xs text-ink-2">
                <LessonText as="span" name="cat-coverage-difference">
                    Difference = observed − normal, in percentage points (pp).
                </LessonText>
            </div>
        </figure>
    );
}
