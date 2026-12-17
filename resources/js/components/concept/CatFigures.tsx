import { useMemo } from 'react';
import { DotPile } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useUnits } from '@/hooks/useUnits';
import {
    CAT_SHAPES,
    CAT_WEIGHTS,
    COMPARISON_DRAWS,
    withIndoorCats,
    KM,
    MAX_KM,
    catPopulation,
    catStatistics,
    meanCurve,
    meanLocations,
} from '@/lib/catSampling';
import { binCounts } from '@/lib/histogram';
import { shapeHeights } from '@/lib/populations';
import { measurement } from '@/lib/units';

type Group = 'sampleSizes' | 'smallSamples' | 'populationShapes' | 'drawCounts';
interface Series {
    label: string;
    weights: number[];
    n: number;
    values: Float64Array;
}

const outdoor = { label: 'Outdoor cats', weights: CAT_WEIGHTS };
const mixed = { label: 'Outdoor + indoor cats', weights: withIndoorCats(CAT_WEIGHTS) };
const uniform = { label: 'Uniform', weights: shapeHeights('flat', CAT_WEIGHTS.length) };

function draw(population: typeof outdoor, n: number, seed: number): Series {
    return { ...population, n, values: catStatistics(population.weights, seed, n, 'mean', 0, COMPARISON_DRAWS) };
}

// Use a common density scale even when exact sample means have different spacings.
function align(series: Series[], width: number | 'exact', guides?: number[]) {
    let lo = Infinity;
    let hi = -Infinity;
    const populations = series.map(({ weights, values, n }) => {
        const { moments } = catPopulation(weights);
        const spread = moments.sd / Math.sqrt(n);
        lo = Math.min(lo, moments.mean - 4 * spread);
        hi = Math.max(hi, moments.mean + 4 * spread);
        for (const value of values) {
            lo = Math.min(lo, value);
            hi = Math.max(hi, value);
        }
        return moments;
    });
    const grid = width === 'exact' ? Math.max(...series.map(({ n }) => KM / n)) : width;
    const domain: [number, number] =
        lo === hi ? [0, MAX_KM] : [Math.floor(lo / grid) * grid, Math.ceil(hi / grid) * grid];
    let peak = 0;
    const panels = series.map((sample, i) => {
        const { values, n } = sample;
        const binWidth = width === 'exact' ? KM / n : width;
        const counts = binCounts(values, values.length, domain, binWidth);
        const moments = populations[i];
        const curve = meanCurve(moments, n, domain[0], domain[1]);
        peak = Math.max(
            peak,
            Math.max(...counts) / (values.length * binWidth),
            curve ? 1 / (curve.sd * Math.sqrt(2 * Math.PI)) : 0,
        );
        const locations = width === 'exact' ? meanLocations(counts, domain[0], binWidth) : undefined;
        return { ...sample, domain, moments, curve, binWidth, locations };
    });
    return panels.map(({ binWidth, ...panel }) => ({
        ...panel,
        histogram: { binWidth, maxShare: peak * binWidth * 1.08, guides },
    }));
}

function comparisons(group: Exclude<Group, 'sampleSizes'>, seed: number) {
    if (group === 'smallSamples') return align([draw(mixed, 5, seed), draw(mixed, 10, seed)], 'exact');
    if (group === 'populationShapes')
        return CAT_SHAPES.flatMap((shape) => align([draw(shape, 50, seed)], shape.id === 'spike' ? KM / 50 : 0.05));
    const all = draw(uniform, 50, seed);
    return align(
        [100, 1000, COMPARISON_DRAWS].map((count) => ({ ...all, values: all.values.subarray(0, count) })),
        0.05,
    );
}

// The larger panel alone samples 25 million cats. Keep those draws off the main thread.
function SampleSizes({ seed }: { seed: number }) {
    const run = useDraws(
        { kind: 'cat-statistic', weights: CAT_WEIGHTS, sampleSize: 2500, statistic: 'mean' },
        COMPARISON_DRAWS,
        seed,
    );
    const panels = useMemo(
        () =>
            run.received === COMPARISON_DRAWS
                ? align(
                      [draw(outdoor, 25, seed), { ...outdoor, n: 2500, values: run.values }],
                      KM / 25,
                      [0.02, 0.05, 0.1],
                  )
                : undefined,
        [run.values, run.received, seed],
    );
    if (run.error) return <div role="alert">{run.error}</div>;
    if (!panels) return <div className="h-[22rem] animate-pulse rounded-xl bg-paper-2" aria-busy="true" />;
    return <Panels group="sampleSizes" panels={panels} />;
}

export function CatFigures({ group, seed }: { group: Group; seed: number }) {
    const panels = useMemo(() => (group === 'sampleSizes' ? undefined : comparisons(group, seed)), [group, seed]);
    return panels ? <Panels group={group} panels={panels} /> : <SampleSizes seed={seed} />;
}

function Panels({ group, panels }: { group: Group; panels: ReturnType<typeof align> }) {
    const distance = measurement(useUnits(), 'km');
    const dark = usePrefersDark();
    const columns =
        group === 'drawCounts'
            ? '@min-[32rem]:grid-cols-3'
            : group === 'populationShapes'
              ? '@min-[19rem]:grid-cols-2 @min-[40rem]:grid-cols-4'
              : '@min-[19rem]:grid-cols-2';
    const common = [
        (group === 'populationShapes' || group === 'drawCounts') && 'n = ' + panels[0].n,
        group !== 'drawCounts' && panels[0].values.length.toLocaleString('en-US') + ' draws',
    ]
        .filter(Boolean)
        .join(' · ');
    return (
        <div className="@container min-w-0 text-ink">
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-ink-2">
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 bg-series-1" />
                    sample means ({distance.symbol})
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-series-2" />
                    normal curve
                </span>
                <span className="ml-auto">{common}</span>
            </div>
            <div className={'grid gap-x-4 gap-y-5 ' + columns}>
                {panels.map(({ n, values, weights, label, moments, domain, histogram, curve, locations }) => {
                    const size = n.toLocaleString('en-US');
                    const count = values.length.toLocaleString('en-US');
                    return (
                        <div key={label + n + count} className="flex min-w-0 flex-col">
                            <strong className="text-center text-sm">
                                {group === 'populationShapes'
                                    ? label
                                    : group === 'drawCounts'
                                      ? count + ' draws'
                                      : 'n = ' + size}
                            </strong>
                            <DotPile
                                plain
                                histogram={histogram}
                                values={values}
                                shown={values.length}
                                received={values.length}
                                total={values.length}
                                height={group === 'populationShapes' ? 158 : 194}
                                domain={domain}
                                center={0}
                                curve={curve}
                                referenceLines={
                                    locations && [
                                        {
                                            label: 'Median',
                                            values: [locations.median],
                                            stroke: 'stroke-ink',
                                            dash: '5 3',
                                        },
                                        {
                                            label: locations.modes.length > 1 ? 'Modes' : 'Mode',
                                            values: locations.modes,
                                            stroke: 'stroke-series-3',
                                            dash: '2 2',
                                        },
                                    ]
                                }
                                markers={[
                                    {
                                        value: moments.mean,
                                        tone: 'gold',
                                        label: 'μ = ' + distance.number(moments.mean, locations ? 3 : 2),
                                    },
                                ]}
                                unit={distance.symbol}
                                digits={3}
                                format={(v, digits) => distance.number(v, Math.max(2, digits))}
                                item={{ one: 'sample mean', many: 'sample means' }}
                                redrawKey={String(dark)}
                                description={label + ', ' + count + ' means of ' + size + ' cats in ' + distance.symbol}
                            />
                            <div className="mt-1 rounded-lg bg-paper-2 px-1 py-1.5">
                                <div className="text-center text-xs text-ink-2">
                                    Population · 0–{distance.format(MAX_KM, 1)}
                                </div>
                                <PopulationChart
                                    discrete
                                    population={{
                                        lo: -KM / 2,
                                        hi: MAX_KM + KM / 2,
                                        digits: 2,
                                        format: distance.number,
                                    }}
                                    heights={weights}
                                    thumbnail
                                    height={48}
                                    description={'Population · ' + label + ' in ' + distance.symbol}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
