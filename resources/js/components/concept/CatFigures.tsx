import { useMemo } from 'react';
import { DotPile } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useUnits } from '@/hooks/useUnits';
import {
    CAT_WEIGHTS,
    COMPARISON_DRAWS,
    FANTASY_ORIGIN,
    FANTASY_WEIGHTS,
    KM,
    MAX_KM,
    catPopulation,
    catStatistics,
    meanCurve,
} from '@/lib/catSampling';
import { binCounts } from '@/lib/histogram';
import { SHAPES, shapeHeights } from '@/lib/populations';
import { measurement } from '@/lib/units';

export function directionLabel(symbol: string) {
    return (symbol === 'mi' ? 'Miles' : 'Kilometers') + ' east (+) and west (−) from home';
}

type Group = 'sampleSizes' | 'smallSamples' | 'populationShapes' | 'drawCounts';
interface Series {
    label: string;
    weights: number[];
    origin: number;
    n: number;
    values: Float64Array;
}

const village = { label: 'Daily distance', weights: CAT_WEIGHTS, origin: 0 };
const shapes = SHAPES.map(({ id, label }) => ({ label, weights: shapeHeights(id, CAT_WEIGHTS.length), origin: 0 }));
const uniform = { label: 'Uniform', weights: shapeHeights('flat', CAT_WEIGHTS.length), origin: 0 };

function draw(population: typeof village, n: number, seed: number): Series {
    return { ...population, n, values: catStatistics(population.weights, seed, n, 'mean', 0, COMPARISON_DRAWS) };
}

// Compute the horizontal extent and tallest relative frequency once per comparison.
function align(series: Series[], binWidth: number, guides?: number[]) {
    let lo = Infinity;
    let hi = -Infinity;
    const populations = series.map(({ weights, origin, values, n }) => {
        const { moments } = catPopulation(weights, origin);
        const spread = moments.sd / Math.sqrt(n);
        lo = Math.min(lo, moments.mean - 4 * spread);
        hi = Math.max(hi, moments.mean + 4 * spread);
        for (const value of values) {
            lo = Math.min(lo, value + origin);
            hi = Math.max(hi, value + origin);
        }
        return moments;
    });
    const domain: [number, number] =
        lo === hi ? [0, MAX_KM] : [Math.floor(lo / binWidth) * binWidth, Math.ceil(hi / binWidth) * binWidth];
    let peak = 0;
    const panels = series.map((sample, i) => {
        const { values, n, origin } = sample;
        const counts = binCounts(values, values.length, domain, binWidth, origin);
        const moments = populations[i];
        const curve = meanCurve(moments, n, domain[0], domain[1]);
        peak = Math.max(
            peak,
            Math.max(...counts) / values.length,
            curve ? binWidth / (curve.sd * Math.sqrt(2 * Math.PI)) : 0,
        );
        return { ...sample, domain, moments, curve };
    });
    const histogram = { binWidth, maxShare: peak * 1.08, guides };
    return panels.map((panel) => ({ ...panel, histogram }));
}

function comparisons(group: Exclude<Group, 'sampleSizes'>, seed: number) {
    if (group === 'smallSamples')
        return align(
            [
                draw(village, 5, seed),
                draw({ label: 'East–west position', weights: FANTASY_WEIGHTS, origin: FANTASY_ORIGIN }, 5, seed),
            ],
            KM / 5,
        );
    if (group === 'populationShapes')
        return shapes.flatMap((shape) =>
            align([draw(shape, 50, seed)], shape.weights.filter((w) => w > 0).length === 1 ? KM : 0.05),
        );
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
                      [draw(village, 25, seed), { ...village, n: 2500, values: run.values }],
                      KM / 25,
                      [0.02, 0.05, 0.1, 0.15],
                  )
                : undefined,
        [run.values, run.received, seed],
    );
    if (run.error) return <div role="alert">{run.error}</div>;
    if (!panels) return <div className="h-[48rem] animate-pulse rounded-xl bg-paper-2" aria-busy="true" />;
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
        group === 'sampleSizes' ? '' : group === 'drawCounts' ? '@min-[38rem]:grid-cols-3' : '@min-[32rem]:grid-cols-2';
    return (
        <div className="@container min-w-0 text-ink">
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-ink-2">
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 bg-series-1" />
                    sample means
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-series-2" />
                    normal curve
                </span>
            </div>
            <div className={'grid gap-x-5 gap-y-6 ' + columns}>
                {panels.map(({ n, values, origin, weights, label, moments, domain, histogram, curve }) => {
                    const size = n.toLocaleString('en-US');
                    const count = values.length.toLocaleString('en-US');
                    const title = origin ? directionLabel(distance.symbol) : label;
                    return (
                        <div key={label + n + count} className="flex min-w-0 flex-col">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-mono text-sm">
                                <strong>n = {size}</strong>
                                <span className="text-xs text-ink-2">{count} draws</span>
                            </div>
                            <DotPile
                                plain
                                histogram={histogram}
                                values={values}
                                shown={values.length}
                                received={values.length}
                                total={values.length}
                                height={group === 'sampleSizes' ? 245 : 195}
                                domain={domain}
                                center={origin}
                                curve={curve}
                                markers={[
                                    {
                                        value: moments.mean,
                                        tone: 'gold',
                                        label: curve ? 'μ = ' + distance.number(moments.mean, 2) : 'σ = 0',
                                    },
                                ]}
                                unit={distance.symbol}
                                digits={3}
                                format={(v, digits) => distance.format(v, Math.max(2, digits))}
                                item={{ one: 'sample mean', many: 'sample means' }}
                                redrawKey={String(dark)}
                                description={title + ', ' + count + ' means of ' + size + ' cats in ' + distance.symbol}
                            />
                            <div className="mt-2 rounded-xl bg-paper-2 px-2 pt-2">
                                <div className="flex flex-wrap justify-between gap-x-2 px-1 text-xs text-ink-2">
                                    <span>Population · {distance.symbol}</span>
                                    <strong>{origin ? 'East (+) / west (−)' : title}</strong>
                                </div>
                                <PopulationChart
                                    discrete
                                    population={{
                                        lo: origin - KM / 2,
                                        hi: origin + MAX_KM + KM / 2,
                                        digits: 2,
                                        format: distance.number,
                                    }}
                                    heights={weights}
                                    height={116}
                                    moments={moments}
                                    description={'Population · ' + title + ' in ' + distance.symbol}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
