import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { type ReactNode, useDeferredValue, useMemo, useRef } from 'react';
import { Choices } from '@/components/controls/Choices';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { CritterIcon } from '@/components/viz/Critters';
import { CatTrail } from '@/components/viz/CatTrail';
import { DotPile, tickValues, type Marker } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { useDraws } from '@/hooks/useSimulation';
import type { Playback } from '@/hooks/usePlayback';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import {
    CAT_SHAPES,
    CAT_WEIGHTS,
    withIndoorCats,
    DRAWS,
    DISTRIBUTION_STATS,
    COMPARISON_DRAWS,
    KM,
    MAX_KM,
    MAX_CATS,
    RunningCatMedian,
    STATISTICS,
    catPopulation,
    catSampleStats,
    oneCatSample,
    catStatistics,
    meanCurve,
    catDrawHistory,
    nextCatDraw,
    sampleCats,
    type parseCatState,
    type Statistic,
} from '@/lib/catSampling';
import { RunningMoments, randomSeed } from '@/lib/examples';
import { LessonText } from './LessonText';
import { CatFigures } from './CatFigures';
import { CatCoverage, CatPrecision, SEFormula, useCatPrecision } from './CatPrecision';
import { CatUncertainty, EstimateCurve, EstimateSE, SampleStatistics } from './CatUncertainty';
import { type Step, Walkthrough } from './Walkthrough';

type State = ReturnType<typeof parseCatState>;
interface Props {
    state: State;
    update: (changes: Partial<State>) => void;
    seed: number;
    redraw: () => void;
    playback: Playback;
}
const axis = {
    lo: -KM / 2,
    hi: MAX_KM + KM / 2,
    digits: 2,
    format: (value: number, places = 2) => String(+value.toFixed(places)),
};
const row = 'flex flex-wrap items-center justify-center gap-2';
const sizeRow = row + ' max-[25rem]:[&_[role=group]_button]:px-2 max-[23rem]:[&_[role=group]_button]:px-1';
const options = [...STATISTICS];
const sizes = [2, 5, 10, 20, 25, 50, 100, MAX_CATS];
const previewCats = 10;
// Leave room for the normal approximation's negative tail, even when the sample means are all positive.
const comparisonDomain: [number, number] = [-2, Math.ceil(MAX_KM)];

export function CatSamplingWalkthrough(props: Props) {
    const { state, update, playback } = props;
    const changePopulation = (weights: number[]) => {
        playback.reset();
        update({
            weights,
            mixedWeights: null,
            sampleSeed: -1,
            drawSizes: [],
            distributionSeed: -1,
            uncertaintyCats: null,
        });
    };
    const population = <PopulationEditor weights={state.weights} onChange={changePopulation} intro />;
    const experiment = <Experiment key={state.step} {...props} onChange={changePopulation} />;
    const model = useCatPrecision(state, props.seed);
    const distance = measurement(useUnits(), 'km');
    const precision = <CatPrecision model={model} update={update} coverage={state.step === 6} />;
    const { uncertaintyCats, uncertaintySeed, uncertaintySize, weights } = state;
    const sample = useMemo(
        () =>
            uncertaintyCats
                ? catSampleStats(Float64Array.from(uncertaintyCats))
                : oneCatSample(weights, uncertaintySeed < 0 ? props.seed : uncertaintySeed, uncertaintySize),
        [weights, uncertaintyCats, uncertaintySeed, uncertaintySize, props.seed],
    );
    const steps: Step[] = [
        {
            anchor: 'identify-population',
            previousAnchor: 'step-1',
            label: 'Identify population',
            title: 'How far on average do a population of cats travel each day?',
            figure: null,
            slots: {
                cat: (
                    <svg
                        viewBox="0 0 220 120"
                        role="img"
                        aria-label="A cat’s winding route through the village"
                        className="mx-auto mb-2 block w-44 sm:float-right sm:ml-5 sm:w-52"
                    >
                        <CatTrail />
                    </svg>
                ),
                population,
                // Older saved revisions use the original slot name.
                sample: population,
            },
        },
        {
            anchor: 'drawing-a-sample',
            previousAnchor: 'step-2',
            label: 'Taking a sample',
            title: 'Taking a sample of cats',
            figure: null,
            slots: { samples: <SingleSample state={state} update={update} /> },
        },
        {
            anchor: 'many-samples',
            blockKey: 'step-many-samples',
            label: 'Many samples',
            title: 'What happens when we draw many samples?',
            figure: null,
            slots: { samples: experiment },
        },
        {
            anchor: 'sampling-distribution',
            previousAnchor: 'step-3',
            blockKey: 'step-3',
            label: 'Sampling distribution',
            title: 'What is the sampling distribution and how do we use it?',
            figure: null,
            slots: { shape: experiment },
        },
        {
            anchor: 'normal-approximation',
            blockKey: 'step-normal-approximation',
            label: 'The normal approximation',
            title: 'What happens as we increase the sample size?',
            figure: null,
            slots: {
                shape: experiment,
                sampleSizes: <CatFigures group="sampleSizes" seed={props.seed} />,
                standardDeviations: <CatFigures group="standardDeviations" seed={props.seed} />,
                smallSamples: <CatFigures group="smallSamples" seed={props.seed} />,
                populationShapes: <CatFigures group="populationShapes" seed={props.seed} />,
            },
        },
        {
            anchor: 'standard-error',
            blockKey: 'step-standard-error',
            label: 'Standard error',
            title: 'Standard error',
            figure: null,
            slots: {
                samples: precision,
                populationSD: distance.format(model.moments.sd, 4),
                catsPerSample: model.n === 1 ? '1 cat' : model.n.toLocaleString('en-US') + ' cats',
                seCalculation: <SEFormula sd={model.moments.sd} n={model.n} />,
                drawCount: model.values.length.toLocaleString('en-US'),
                simulatedSD: model.simulatedSD === undefined ? '—' : distance.format(model.simulatedSD, 4),
                difference:
                    model.difference === undefined
                        ? '—'
                        : distance.format(model.difference, distance.value(model.difference) < 0.0001 ? 6 : 4),
                population: (
                    <PopulationDetails open={false}>
                        <PopulationEditor weights={weights} onChange={changePopulation} showPresets />
                    </PopulationDetails>
                ),
                fourfold: <CatFigures group="fourfold" seed={props.seed} />,
            },
        },
        {
            anchor: 'quantifying-uncertainty',
            blockKey: 'step-quantifying-uncertainty',
            label: 'Quantifying uncertainty',
            title: 'Quantifying uncertainty',
            figure: null,
            slots: {
                ranges: precision,
                coverage: <CatCoverage model={model} />,
                samples: (
                    <CatUncertainty state={state} update={update} sample={sample}>
                        <PopulationEditor weights={weights} sample={sample} />
                    </CatUncertainty>
                ),
                statistics: <SampleStatistics sample={sample} />,
                standardError: <EstimateSE sample={sample} />,
                estimatedCurve: <EstimateCurve sample={sample} />,
                proportions: <EstimateCurve sample={sample} coverage />,
            },
        },
    ];
    return (
        <Walkthrough
            steps={steps}
            current={state.step}
            onChange={(step) => {
                playback.pause();
                update({ step });
            }}
        />
    );
}

function PopulationDetails({ children, open = true }: { children: ReactNode; open?: boolean }) {
    return (
        <details open={open} className="min-w-0 rounded-2xl border border-dashed border-ink-3">
            <summary className="cursor-pointer px-3 py-3 text-sm font-semibold text-ink sm:px-4 sm:text-base">
                <LessonText as="span" name="cat-population-distribution">
                    Population distribution
                </LessonText>
            </summary>
            <div className="flex min-w-0 flex-col gap-4 px-3 pb-4 sm:px-4">{children}</div>
        </details>
    );
}

function signedError(value: number, digits: number) {
    const magnitude = Math.abs(value).toFixed(digits);
    if (Number(magnitude) === 0) return magnitude;
    return (value < 0 ? '−' : '+') + magnitude;
}

function SingleSample({ state, update }: Pick<Props, 'state' | 'update'>) {
    const { weights, sampleSize, sampleSeed, drawSizes } = state;
    const ledger = useRef<HTMLDivElement>(null);
    const { moments, draws } = useMemo(
        () => catDrawHistory(weights, sampleSeed, drawSizes),
        [weights, sampleSeed, drawSizes],
    );
    const distance = measurement(useUnits(), 'km');
    const sample = drawSizes[0] === sampleSize ? draws[0] : undefined;
    const number = (value: number) => distance.value(value).toFixed(2);
    const signed = (value: number) => signedError(distance.value(value), 2);
    const format = (value: number) => number(value) + ' ' + distance.symbol;

    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={sizeRow}>
                <NumberControl
                    label="Cats per sample"
                    value={sampleSize}
                    min={2}
                    max={MAX_CATS}
                    format={compact}
                    log
                    step={1}
                    presets={sizes}
                    onChange={(size) => {
                        if (size !== sampleSize) update({ sampleSize: size });
                    }}
                />
                <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                        update(nextCatDraw(state));
                        if (ledger.current) ledger.current.scrollTop = 0;
                    }}
                >
                    {sample ? 'Draw another sample' : 'Draw a sample'}
                </button>
            </div>
            <PopulationChart
                population={{ ...axis, format: distance.number }}
                discrete
                heights={weights}
                moments={moments}
                sample={sample}
                height={240}
                description={`Daily distance outdoors in ${distance.symbol}. ${sample ? 'Each orange dot represents one sampled cat.' : ''}`}
            />
            <div className={row + ' -mt-3 text-xs text-ink-2'}>
                <LessonText as="span" name="cat-sample-distance">
                    Distance outdoors (<>{distance.symbol}</>/day)
                </LessonText>
                {sample && (
                    <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="size-2.5 rounded-full border border-ink bg-series-2" />
                        <LessonText as="span" name="cat-sample-dot">
                            One cat
                        </LessonText>
                    </span>
                )}
            </div>
            <dl className="mx-auto flex flex-wrap justify-center gap-x-5 gap-y-2 rounded-xl border-2 border-ink bg-card px-3 py-2 font-mono text-sm tabular-nums shadow-[2px_2px_0_var(--color-ink)]">
                <div className="flex gap-2">
                    <dt className="text-ink-2">
                        <LessonText as="span" name="cat-sample-mean">
                            Sample mean
                        </LessonText>
                    </dt>
                    <dd>{sample ? format(sample.average) : '—'}</dd>
                </div>
                <div className="flex gap-2">
                    <dt className="text-ink-2">
                        <LessonText as="span" name="cat-sample-sd">
                            Sample SD
                        </LessonText>
                    </dt>
                    <dd>{sample ? format(sample.sd) : '—'}</dd>
                </div>
            </dl>
            {sample && (
                <ol aria-label="Sampled cats" className="flex max-h-40 flex-wrap justify-center gap-2 overflow-y-auto">
                    {Array.from(sample.values.subarray(0, 50), (value, index) => (
                        <li
                            key={index}
                            className="flex items-center gap-1 rounded-xl bg-paper-2 px-2 py-1.5 font-mono text-xs tabular-nums"
                        >
                            <CritterIcon id="cats" />
                            {format(value)}
                        </li>
                    ))}
                    {sample.values.length > 50 && (
                        <LessonText name="cat-more-distances" as="li" className="self-center text-xs text-ink-2">
                            … <>{sample.values.length - 50}</> more cats
                        </LessonText>
                    )}
                </ol>
            )}
            {draws.length > 0 && (
                <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <LessonText name="cat-draw-history" as="h3" className="font-bold">
                            Draw history (<>{distance.symbol}</>/day)
                        </LessonText>
                        <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => update({ sampleSeed: -1, drawSizes: [] })}
                        >
                            Clear history
                        </button>
                    </div>
                    <LessonText name="cat-sampling-error" className="text-sm text-ink-2">
                        Sampling error is the sample value minus the population value. The population mean is{' '}
                        <>{format(moments.mean)}</> and the population SD is <>{format(moments.sd)}</>.
                    </LessonText>
                    <div ref={ledger} className="max-h-56 overflow-auto rounded-xl border border-rule">
                        <table
                            aria-label="Draw history"
                            className="w-full text-right text-xs tabular-nums sm:text-sm [&_th]:px-1 [&_td]:px-1 [&_th]:py-2 [&_td]:py-2 sm:[&_th]:px-3 sm:[&_td]:px-3"
                        >
                            <thead className="sticky top-0 bg-paper-2 text-ink-2">
                                <tr>
                                    <th scope="col" className="text-left">
                                        Draw
                                    </th>
                                    <th scope="col">Cats</th>
                                    <th scope="col" className="border-l border-rule">
                                        Mean
                                    </th>
                                    <th scope="col">Mean error</th>
                                    <th scope="col" className="border-l border-rule">
                                        SD
                                    </th>
                                    <th scope="col">SD error</th>
                                </tr>
                            </thead>
                            <tbody>
                                {draws.map((draw) => (
                                    <tr
                                        key={draw.number}
                                        className="border-t border-rule first:bg-series-1/5 first:font-semibold"
                                    >
                                        <th scope="row" className="text-left font-normal text-ink-2">
                                            {draw.number}
                                        </th>
                                        <td>{compact(draw.values.length)}</td>
                                        <td className="border-l border-rule">{number(draw.average)}</td>
                                        <td>{signed(draw.meanError)}</td>
                                        <td className="border-l border-rule">{number(draw.sd)}</td>
                                        <td>{signed(draw.sdError)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

interface PopulationProps {
    weights: number[];
    onChange?: (weights: number[]) => void;
    intro?: boolean;
    showPresets?: boolean;
    original?: number[];
    sample?: { values: ArrayLike<number>; average?: number };
}

function PopulationEditor({ weights, onChange, intro, showPresets, sample, original = CAT_WEIGHTS }: PopulationProps) {
    const distance = measurement(useUnits(), 'km');
    const { moments, zero } = catPopulation(weights);
    const matches = (shape: number[]) => shape.every((height, i) => height === weights[i]);
    const restore = onChange && (
        <button className="btn btn-sm" type="button" disabled={matches(original)} onClick={() => onChange(original)}>
            Restore population
        </button>
    );
    return (
        <div className="flex min-w-0 flex-col gap-3 text-ink">
            <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <LessonText as="h3" name="cat-population" className="font-bold">
                        Population · <>{distance.symbol}</> per day
                    </LessonText>
                    <span className="font-mono text-xs text-ink-2">
                        {(100 * zero).toFixed(1)}% at 0 {distance.symbol}
                    </span>
                </div>
                {onChange && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <LessonText as="span" name="cat-draw" className="text-sm text-ink-2">
                            Drag across the graph to reshape the population or pick a shape.
                        </LessonText>
                        {!showPresets && restore}
                    </div>
                )}
            </div>
            {onChange && showPresets && (
                <div role="group" aria-label="Population shape presets" className="flex flex-wrap items-center gap-1.5">
                    {CAT_SHAPES.map(({ label, weights: shape }) => (
                        <button
                            className="rounded-full border-2 border-rule bg-card px-3 py-1 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                            type="button"
                            key={label}
                            aria-pressed={matches(shape)}
                            onClick={() => onChange(shape)}
                        >
                            {label}
                        </button>
                    ))}
                    {restore}
                </div>
            )}
            <PopulationChart
                population={{ ...axis, format: distance.number }}
                discrete
                heights={weights}
                onChange={onChange}
                moments={moments}
                sample={sample}
                height={intro ? 280 : 175}
                description={`Daily distance outdoors per cat in ${distance.symbol}.${sample ? ' Each orange dot represents one sampled cat.' : ''}`}
            />
            {intro && (
                <div className={row}>
                    <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-xl border-2 border-ink bg-card px-3 py-1.5 font-mono text-sm text-ink-2 tabular-nums shadow-[2px_2px_0_var(--color-ink)]">
                        <div className="flex gap-2">
                            <dt>Mean μ</dt>
                            <dd className="text-ink">
                                {distance.value(moments.mean).toFixed(2)} {distance.symbol}
                            </dd>
                        </div>
                        <div className="flex gap-2">
                            <dt>SD σ</dt>
                            <dd className="text-ink">
                                {distance.value(moments.sd).toFixed(2)} {distance.symbol}
                            </dd>
                        </div>
                    </dl>
                </div>
            )}
        </div>
    );
}

function StatisticSummary({
    statistic,
    reference,
    estimate,
    sd,
}: {
    statistic: Statistic;
    reference: number;
    estimate?: number;
    sd?: number;
}) {
    const distance = measurement(useUnits(), statistic === 'variance' ? 'km²' : 'km');
    const format = (value?: number) =>
        value === undefined ? '—' : distance.value(value).toFixed(4) + ' ' + distance.symbol;
    const name = statistic === 'sd' ? 'SD' : statistic;
    const plural = statistic === 'maximum' ? 'maxima' : name + 's';
    const mean = statistic === 'mean';
    return (
        <div className="@container">
            <dl className="grid items-center gap-x-3 gap-y-1 rounded-xl bg-paper-2 px-2 py-2 text-[clamp(10px,4cqw,12px)] whitespace-nowrap text-ink-2 tabular-nums @min-[26rem]:grid-cols-[1fr_auto] @min-[40rem]:grid-cols-[1fr_auto_1fr_auto] @min-[40rem]:gap-x-4 @min-[40rem]:px-3 [&_dd]:font-mono [&_dd]:text-ink [&_dd]:max-[30rem]:mb-1 @min-[26rem]:[&_dd]:text-right">
                <dt className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="w-3 shrink-0 border-t-2 border-gold" />
                    {mean ? (
                        <LessonText as="span" name="cat-reference-mean">
                            Population mean (truth)
                        </LessonText>
                    ) : (
                        <LessonText as="span" name="cat-reference-statistic">
                            Population <>{name}</>
                        </LessonText>
                    )}
                </dt>
                <dd>{format(reference)}</dd>
                <dt className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="w-3 shrink-0 border-t-2 border-dashed border-ink" />
                    {mean ? (
                        <LessonText as="span" name="cat-average-mean">
                            Average of sample means (estimate)
                        </LessonText>
                    ) : statistic === 'median' ? (
                        <LessonText as="span" name="cat-median-of-medians">
                            Median of sample medians
                        </LessonText>
                    ) : statistic === 'maximum' ? (
                        <LessonText as="span" name="cat-maximum-of-maxima">
                            Maximum of sample maxima
                        </LessonText>
                    ) : (
                        <LessonText as="span" name="cat-average-statistic">
                            Average of sample <>{plural}</>
                        </LessonText>
                    )}
                </dt>
                <dd>{format(estimate)}</dd>
                <dt className="@min-[40rem]:col-start-3 @min-[40rem]:row-start-1">
                    {mean ? (
                        <LessonText as="span" name="cat-average-error">
                            Sampling error
                        </LessonText>
                    ) : (
                        <LessonText as="span" name="cat-statistic-difference">
                            Difference
                        </LessonText>
                    )}
                </dt>
                <dd className="@min-[40rem]:col-start-4 @min-[40rem]:row-start-1">
                    {estimate !== undefined
                        ? signedError(distance.value(estimate - reference), 4) + ' ' + distance.symbol
                        : '—'}
                </dd>
                <dt>
                    {mean ? (
                        <LessonText as="span" name="cat-sd-mean">
                            SD of sample means
                        </LessonText>
                    ) : (
                        <LessonText as="span" name="cat-statistic-spread">
                            SD of sample <>{plural}</>
                        </LessonText>
                    )}
                </dt>
                <dd>{format(sd)}</dd>
            </dl>
        </div>
    );
}

function Experiment({
    state,
    update,
    seed: pageSeed,
    redraw,
    playback,
    onChange,
}: Props & Pick<PopulationProps, 'onChange'>) {
    const { step } = state;
    const distribution = step === 3;
    const comparison = step === 4;
    const includeIndoor = comparison && state.includeIndoor;
    const mixed = useMemo(() => withIndoorCats(state.weights), [state.weights]);
    const weights = includeIndoor ? (state.mixedWeights ?? mixed) : state.weights;
    const statistic = comparison ? 'mean' : distribution ? state.distributionStatistic : state.statistic;
    const seed = distribution && state.distributionSeed >= 0 ? state.distributionSeed : pageSeed;
    const target = comparison
        ? COMPARISON_DRAWS
        : distribution
          ? state.distributionSeed < 0
              ? 0
              : DRAWS
          : Math.min(playback.revealed, DRAWS);
    // Keep the current draws when resuming or adding to a run.
    const startOrExtend = (action: () => void) => {
        if (target === 0) redraw();
        action();
    };
    const comparisonSize = useDeferredValue(state.n);
    const n = comparison ? comparisonSize : distribution ? state.distributionSize : state.manySize;
    const shape = useDeferredValue(weights);
    const population = useMemo(() => catPopulation(shape), [shape]);
    // Small draws render immediately, including on the server. The worker
    // reproduces that prefix and extends it without keeping the raw samples.
    const warmup = distribution ? 0 : Math.min(COMPARISON_DRAWS, Math.floor(100_000 / n));
    const initial = useMemo(
        () => catStatistics(shape, seed, n, statistic, 0, warmup),
        [shape, seed, n, statistic, warmup],
    );
    const requested =
        target <= warmup
            ? 0
            : playback.playing && !comparison
              ? Math.min(DRAWS, 2 ** Math.ceil(Math.log2(target)))
              : target;
    const run = useDraws({ kind: 'cat-statistic', weights: shape, sampleSize: n, statistic }, requested, seed);
    const values = run.received > warmup ? run.values : initial;
    const shown = Math.min(target, Math.max(warmup, run.received));
    const latest = shown - 1;
    const active = playback.playing || (shown < target && !run.error);
    const statisticLabel = statistic === 'sd' ? 'SD' : statistic;
    const running = useRef(new RunningMoments());
    const summary = useMemo(() => running.current.of(values, shown), [values, shown]);
    const medians = useMemo(() => (statistic === 'median' ? new RunningCatMedian() : undefined), [statistic]);
    const sample = useMemo(() => {
        if (comparison || latest < 0) return undefined;
        const draw = sampleCats(shape, seed, n, 1, latest);
        return {
            values: draw.values,
            average: statistic === 'mean' ? draw.means[0] : undefined,
        };
    }, [comparison, latest, shape, seed, n, statistic]);
    const reference = {
        mean: population.moments.mean,
        median: population.median,
        variance: population.moments.sd ** 2,
        sd: population.moments.sd,
        maximum: population.maximum,
    }[statistic];
    // Other steps extend the axis as new samples arrive.
    const range = useMemo(() => ({ end: 0, max: -Infinity }), [values]);
    const end = comparison ? 0 : step === 2 && statistic !== 'maximum' && values === initial ? warmup : shown;
    if (end < range.end) Object.assign(range, { end: 0, max: -Infinity });
    while (range.end < end) range.max = Math.max(range.max, values[range.end++]);
    const curve = useMemo(
        () => (comparison ? meanCurve(population.moments, n) : undefined),
        [comparison, population, n],
    );
    const estimate =
        statistic === 'maximum' ? (shown ? range.max : undefined) : medians ? medians.of(values, shown) : summary?.mean;
    const high = Math.max(1, Math.ceil(range.max), Math.ceil(reference));
    const domain = useMemo((): [number, number] => (comparison ? comparisonDomain : [0, high]), [comparison, high]);
    const units = useUnits();
    const distance = measurement(units, 'km');
    const ticks = comparison
        ? tickValues([distance.value(domain[0]), distance.value(domain[1])]).map(distance.source)
        : undefined;
    const variance = statistic === 'variance';
    const resolution = {
        mean: KM / n,
        variance: undefined,
        sd: undefined,
        median: n % 2 === 0 ? KM / 2 : KM,
        maximum: KM,
    }[statistic];
    const result = measurement(units, variance ? 'km²' : 'km');
    const unit = result.symbol;
    const display = (value: number, digits = 2) => axis.format(result.value(value), digits) + ' ' + unit;
    const dark = usePrefersDark();
    const symbol = { mean: 'μ', median: 'Population median', variance: 'σ²', sd: 'σ', maximum: 'Population maximum' }[
        statistic
    ];
    const markers: Marker[] = [{ value: reference, label: symbol + ' = ' + result.number(reference, 4), tone: 'gold' }];
    if (estimate !== undefined) {
        const label =
            statistic === 'median'
                ? 'Median of sample medians'
                : statistic === 'maximum'
                  ? 'Max of sample maxima'
                  : 'Avg';
        markers.push({
            value: estimate,
            label: label + ' = ' + result.number(estimate, 4),
            tone: 'ink',
            dashed: true,
        });
    }
    const sampleCount = (
        <span className="font-mono text-xs text-ink-2">
            {shown.toLocaleString('en-US')}
            {shown < target && ' / ' + target.toLocaleString('en-US')} {target === 1 ? 'sample' : 'samples'} of{' '}
            {compact(n)}
        </span>
    );
    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={sizeRow}>
                <NumberControl
                    label="Cats per sample"
                    min={comparison ? 1 : 2}
                    max={MAX_CATS}
                    format={compact}
                    step={1}
                    log
                    value={comparison ? state.n : n}
                    presets={comparison ? [1, 2, 5, 10, 20, 30, 100, MAX_CATS] : sizes}
                    onChange={(size) => {
                        if (comparison) update({ n: size });
                        else if (distribution) {
                            if (size !== n) update({ distributionSize: size, distributionSeed: -1 });
                        } else if (size !== state.manySize) {
                            playback.reset();
                            update({ manySize: size });
                        }
                    }}
                />
            </div>
            {!comparison && (
                <div className={row}>
                    <Choices
                        label="Statistic"
                        selected={statistic}
                        options={distribution ? DISTRIBUTION_STATS : options}
                        onSelect={(key) => {
                            if (key === statistic) return;
                            if (distribution) {
                                update({
                                    distributionStatistic: DISTRIBUTION_STATS.find((o) => o.key === key)!.key,
                                    distributionSeed: -1,
                                });
                            } else update({ statistic: options.find((o) => o.key === key)!.key });
                        }}
                    />
                </div>
            )}
            {(distribution || comparison) && (
                <div className={row}>
                    {comparison && (
                        <button
                            type="button"
                            className="rounded-full border-2 border-rule px-3 py-1.5 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                            aria-pressed={includeIndoor}
                            onClick={() => update({ includeIndoor: !includeIndoor })}
                        >
                            Include indoor cats
                        </button>
                    )}
                    {distribution && (
                        <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => update({ distributionSeed: active ? -1 : randomSeed() })}
                        >
                            {active ? 'Cancel' : 'Draw samples'}
                        </button>
                    )}
                </div>
            )}
            {step === 2 && (
                <div className={row}>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={shown === DRAWS}
                        onClick={active ? () => playback.pauseAt(shown) : () => startOrExtend(playback.play)}
                    >
                        {active ? 'Pause' : 'Play'}
                    </button>
                    {[1, 10, 100, 1000, 10_000].map((k) => (
                        <button
                            type="button"
                            className="btn btn-sm"
                            key={k}
                            disabled={target === DRAWS}
                            onClick={() => startOrExtend(() => playback.add(Math.min(DRAWS - target, k)))}
                        >
                            {k === 1 ? 'Add 1 sample' : 'Add ' + compact(k)}
                        </button>
                    ))}
                    <button type="button" className="btn btn-sm" onClick={playback.reset}>
                        Reset
                    </button>
                </div>
            )}
            {!comparison && (
                <div className={row + ' rounded-xl bg-paper-2 p-2 font-mono text-xs'}>
                    {sample ? (
                        <>
                            <span className="flex min-w-0 items-center gap-1">
                                <span className="truncate">
                                    {Array.from(sample.values.subarray(0, previewCats), (x) => distance.number(x)).join(
                                        ', ',
                                    )}
                                    {sample.values.length > previewCats ? ', …' : ''}
                                </span>{' '}
                                {distance.symbol}
                            </span>
                            <strong>
                                → {statisticLabel} {display(values[latest], 4)}
                            </strong>
                        </>
                    ) : (
                        <span>—</span>
                    )}
                </div>
            )}
            {run.error && <div role="alert">{run.error}</div>}
            <DotPile
                values={values}
                shown={shown}
                received={shown}
                total={Math.max(1, shown)}
                domain={domain}
                fixedAxis={comparison}
                ticks={ticks}
                center={0}
                curve={curve}
                resolution={resolution}
                unit={unit}
                format={(x, places) => display(x, Math.max(places, distance.factor === 1 ? 0 : 2))}
                digits={2}
                item={{ one: 'sample ' + statisticLabel, many: 'samples' }}
                redrawKey={String(dark)}
                legendNote={sampleCount}
                description={
                    comparison
                        ? 'Sampling distribution of the sample mean in ' + unit
                        : 'Histogram of sample ' + statisticLabel + ' values in ' + unit
                }
                markers={markers}
            />
            <StatisticSummary statistic={statistic} reference={reference} estimate={estimate} sd={summary?.sd} />
            <PopulationDetails>
                <PopulationEditor
                    weights={weights}
                    showPresets={comparison}
                    original={includeIndoor ? mixed : CAT_WEIGHTS}
                    onChange={
                        includeIndoor
                            ? (mixedWeights) => update({ mixedWeights: mixedWeights === mixed ? null : mixedWeights })
                            : onChange
                    }
                    sample={sample}
                />
            </PopulationDetails>
            {comparison && !curve && (
                <LessonText name="cat-constant">
                    Every cat travels the same distance, so every sample has the same mean.
                </LessonText>
            )}
        </div>
    );
}
