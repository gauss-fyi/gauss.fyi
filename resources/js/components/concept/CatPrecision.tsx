import { useDeferredValue, useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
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

type State = Pick<ReturnType<typeof parseCatState>, 'weights' | 'precisionSize' | 'precisionSeed'>;
interface Props {
    update: (changes: Partial<State>) => void;
    model: ReturnType<typeof useCatPrecision>;
    coverage?: 'SE' | 'SD';
    fitSamples?: boolean;
}

const row = 'flex flex-wrap items-center justify-center gap-2';

// Central areas under the standard normal curve, rounded to two decimal places.
const normalRanges = [
    { z: 1, percent: 68.27 },
    { z: 2, percent: 95.45 },
    { z: Z99, percent: 99 },
];

export function useCatPrecision(state: State, seed: number, active: boolean) {
    const size = state.precisionSize;
    const n = useDeferredValue(size);
    const weights = useDeferredValue(state.weights);
    const { moments } = useMemo(() => catPopulation(weights), [weights]);
    const runSeed = state.precisionSeed < 0 ? seed : state.precisionSeed;
    const run = useDraws(
        { kind: 'cat-statistic', weights, sampleSize: n, statistic: 'mean' },
        active ? COMPARISON_DRAWS : 0,
        runSeed,
    );
    const values = useMemo(() => run.values.subarray(0, run.received), [run.values, run.received]);
    const ranges = useMemo(() => {
        return normalRanges.map(({ z }) => ({ z, ...meanBand(moments, n, z, values) }));
    }, [moments, n, values]);
    const simulatedSD = useMemo(() => new RunningMoments().of(values, values.length)?.sd, [values]);
    const difference = simulatedSD === undefined ? undefined : Math.abs(simulatedSD - ranges[0].se);
    return { n, size, moments, values, ranges, simulatedSD, difference, error: run.error };
}

export function CatPrecision({ update, model, coverage, fitSamples = false }: Props) {
    const { n, size, moments, values, ranges, error } = model;
    const distance = measurement(useUnits(), 'km');
    const dark = usePrefersDark();
    const band = ranges[0];
    const scale = useMemo(() => {
        if (!moments.sd) return undefined;
        const result = standardErrorScale(moments, n);
        if (fitSamples) {
            // Include the full simulated tails, even for small samples from a skewed population.
            const { binWidth } = result;
            for (const value of values) {
                result.domain[0] = Math.min(result.domain[0], value - binWidth);
                result.domain[1] = Math.max(result.domain[1], value + binWidth);
            }
            result.pixelsPerDensity = 350 * band.se;
        }
        return result;
    }, [moments, n, values, fitSamples, band.se]);
    const curve = useMemo(() => meanCurve(moments, n), [moments, n]);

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
                    onChange={(v) => update({ precisionSize: v })}
                />
                <button type="button" className="btn btn-sm" onClick={() => update({ precisionSeed: randomSeed() })}>
                    Redraw
                </button>
            </div>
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
                    height={coverage ? 345 : 215}
                    showLatest={false}
                    showTooltip={false}
                    center={0}
                    domain={scale?.domain ?? [0, MAX_KM]}
                    densityScale={scale}
                    resolution={KM / n}
                    curve={curve}
                    bracket={curve && !coverage ? seBracket(moments.mean, band.se, distance) : undefined}
                    bands={curve && coverage ? normalBands(moments.mean, band.se, distance, coverage) : undefined}
                    markers={[{ tone: 'gold', value: moments.mean, label: 'μ = ' + distance.format(moments.mean, 4) }]}
                    unit={distance.symbol}
                    digits={3}
                    format={(v, digits) => distance.format(v, Math.max(2, digits))}
                    item={{ one: 'sample mean', many: 'samples' }}
                    redrawKey={String(dark)}
                    description={
                        `Sample means for ${n} cats, population mean ${distance.format(moments.mean, 4)}` +
                        (curve && coverage ? ', approximate normal curve coverage' : '')
                    }
                />
            </div>
        </div>
    );
}

export function SEFormula({ sd, n, estimated = false }: { sd: number; n: number; estimated?: boolean }) {
    const distance = measurement(useUnits(), 'km');
    const symbol = estimated ? String.raw`\widehat{\mathrm{SE}}` : String.raw`\mathrm{SE}`;
    const numerator = estimated ? 's' : String.raw`\sigma`;
    return (
        <div className={row}>
            <Tex>{String.raw`\displaystyle ${symbol}(\bar{x})=\frac{${numerator}}{\sqrt{n}}`}</Tex>
            <Tex>{String.raw`\displaystyle \approx\frac{${distance.number(sd, 4)}}{\sqrt{${n}}}`}</Tex>
            <Tex>{String.raw`\approx ${distance.number(sd / Math.sqrt(n), 4)}\,\mathrm{${distance.symbol}}`}</Tex>
        </div>
    );
}

export function seBracket(mean: number, se: number, distance: ReturnType<typeof measurement>) {
    return { from: mean, to: mean + se, label: '1 SE = ' + distance.format(se, 4) };
}

export function normalBands(
    mean: number,
    se: number,
    distance: ReturnType<typeof measurement>,
    label: 'SE' | 'SD' = 'SE',
) {
    return normalRanges
        .slice()
        .reverse()
        .map(({ z, percent }) => ({
            z,
            percent,
            lower: mean - z * se,
            upper: mean + z * se,
            label: `±${z} ${label} (≈${Math.round(percent)}%)`,
            halfWidthLabel: z === 1 ? `1 ${label} = ${distance.format(se, 4)}` : undefined,
        }));
}

export function MeanCoverageTable({ model, normal = false }: { model: Props['model']; normal?: boolean }) {
    const count = model.values.length;
    return (
        <div className="@container min-w-0 text-ink">
            <table
                aria-label={normal ? 'Standard normal curve' : 'Simulated sample means'}
                className="w-full text-right text-xs @min-[22rem]:text-sm"
            >
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="text-left">
                            {normal ? 'z-score range' : 'Range'}
                        </th>
                        {!normal && <th scope="col">Means inside</th>}
                        <th scope="col">Percentage</th>
                        {!normal && (
                            <th scope="col" className="pl-2">
                                Difference vs. normal curve
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                    {normalRanges.map(({ z, percent }, index) => {
                        const { inside } = model.ranges[index];
                        const observed = count ? (100 * inside) / count : undefined;
                        const percentage = normal ? percent : observed;
                        const difference = observed === undefined ? undefined : +(observed - percent).toFixed(2);
                        return (
                            <tr key={z} className="border-t border-rule">
                                <th scope="row" className="py-2 text-left whitespace-nowrap">
                                    {normal ? `−${z} to +${z}` : `±${z} SE`}
                                </th>
                                {!normal && (
                                    <td>
                                        {count ? inside.toLocaleString('en-US') : '—'}
                                        {count ? (
                                            <span className="hidden text-ink-2 @min-[25rem]:inline">
                                                {' '}
                                                of {count.toLocaleString('en-US')}
                                            </span>
                                        ) : null}
                                    </td>
                                )}
                                <td className="font-semibold text-series-1">
                                    {percentage === undefined ? '—' : percentage.toFixed(2) + '%'}
                                </td>
                                {!normal && (
                                    <td
                                        className="font-semibold whitespace-nowrap text-red"
                                        title="Simulated minus normal, in percentage points"
                                    >
                                        {difference === undefined
                                            ? '—'
                                            : (difference > 0 ? '+' : '') + difference.toFixed(2) + ' pp'}
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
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
