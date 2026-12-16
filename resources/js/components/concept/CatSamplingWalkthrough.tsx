import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { type ReactNode, useDeferredValue, useMemo, useRef } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { CritterIcon } from '@/components/viz/Critters';
import { CatTrail } from '@/components/viz/CatTrail';
import { DotPile, type Marker } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import type { Playback } from '@/hooks/usePlayback';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import {
    CAT_WEIGHTS,
    DRAWS,
    COMPARISON_DRAWS,
    KM,
    MAX_KM,
    STATISTICS,
    catPopulation,
    catStatistics,
    meanCurve,
    catDrawHistory,
    nextCatDraw,
    sampleCats,
    type parseCatState,
} from '@/lib/catSampling';
import { RunningMoments, type SampleMoments } from '@/lib/examples';
import { SHAPES, shapeHeights } from '@/lib/populations';
import { LessonText } from './LessonText';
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
const options = [...STATISTICS];
const presets = SHAPES.map(({ id, label }) => ({ label, weights: shapeHeights(id, CAT_WEIGHTS.length) }));

export function CatSamplingWalkthrough(props: Props) {
    const { state, update, playback } = props;
    const changePopulation = (weights: number[]) => {
        playback.reset();
        update({ weights, sampleSeed: -1, drawSizes: [] });
    };
    const population = <PopulationEditor weights={state.weights} onChange={changePopulation} intro />;
    const experiment = <Experiment {...props} onChange={changePopulation} />;
    const steps: Step[] = [
        {
            anchor: 'step-1',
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
            anchor: 'step-2',
            label: 'Taking a sample',
            title: 'Taking a sample of cats',
            figure: null,
            slots: { samples: <SingleSample state={state} update={update} /> },
        },
        {
            anchor: 'many-samples',
            blockKey: 'step-many-samples',
            label: 'Many samples',
            title: 'What is a sampling distribution?',
            figure: null,
            slots: { samples: experiment },
        },
        {
            anchor: 'step-3',
            blockKey: 'step-3',
            label: 'The shape of the distribution',
            title: 'What happens as we increase the sample size?',
            figure: null,
            slots: { shape: experiment },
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

function PopulationDetails({ children }: { children: ReactNode }) {
    return (
        <details className="min-w-0 rounded-2xl border border-dashed border-ink-3">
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
            <PopulationDetails>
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
            </PopulationDetails>
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    value={sampleSize}
                    min={2}
                    max={50}
                    presets={[2, 5, 10, 25, 50]}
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
                    {Array.from(sample.values, (value, index) => (
                        <li
                            key={index}
                            className="flex items-center gap-1 rounded-xl bg-paper-2 px-2 py-1.5 font-mono text-xs tabular-nums"
                        >
                            <CritterIcon id="cats" />
                            {format(value)}
                        </li>
                    ))}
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
                                        <td>{draw.values.length}</td>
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
    onChange: (weights: number[]) => void;
    intro?: boolean;
    sample?: { values: ArrayLike<number>; average?: number };
}

function PopulationEditor({ weights, onChange, intro, sample }: PopulationProps) {
    const distance = measurement(useUnits(), 'km');
    const { moments, zero } = catPopulation(weights);
    const matches = (shape: number[]) => shape.every((height, i) => height === weights[i]);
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
                <LessonText as="span" name="cat-draw" className="text-sm text-ink-2">
                    Drag across the graph to reshape the population.
                </LessonText>
            </div>
            <div role="group" aria-label="Population shape presets" className="flex flex-wrap items-center gap-1.5">
                {presets.map(({ label, weights: shape }) => (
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
                <button
                    className="btn btn-sm"
                    type="button"
                    disabled={matches(CAT_WEIGHTS)}
                    onClick={() => onChange(CAT_WEIGHTS)}
                >
                    Restore population
                </button>
            </div>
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

function MeanSummary({ populationMean, means }: { populationMean: number; means?: SampleMoments }) {
    const distance = measurement(useUnits(), 'km');
    const format = (value?: number) =>
        value === undefined ? '—' : distance.value(value).toFixed(4) + ' ' + distance.symbol;
    return (
        <dl className="grid grid-cols-[1fr_5.75rem] items-center gap-x-2 gap-y-2 rounded-xl bg-paper-2 px-3 py-2 text-sm text-ink-2 tabular-nums sm:grid-cols-[1.2fr_5.75rem_1fr_5.75rem] sm:gap-x-4 [&_dd]:text-right [&_dd]:font-mono [&_dd]:text-ink">
            <dt className="flex items-center gap-2">
                <span aria-hidden="true" className="w-4 shrink-0 border-t-2 border-gold" />
                <LessonText as="span" name="cat-reference-mean">
                    Population mean
                </LessonText>
            </dt>
            <dd>{format(populationMean)}</dd>
            <dt className="flex items-center gap-2">
                <span aria-hidden="true" className="w-4 shrink-0 border-t-2 border-dashed border-ink" />
                <LessonText as="span" name="cat-average-mean">
                    Average of sample means
                </LessonText>
            </dt>
            <dd>{format(means?.mean)}</dd>
            <dt className="sm:col-start-3 sm:row-start-1">
                <LessonText as="span" name="cat-average-error">
                    Sampling error
                </LessonText>
            </dt>
            <dd className="sm:col-start-4 sm:row-start-1">
                {means ? signedError(distance.value(means.mean - populationMean), 4) + ' ' + distance.symbol : '—'}
            </dd>
            <dt>
                <LessonText as="span" name="cat-sd-mean">
                    SD of sample means
                </LessonText>
            </dt>
            <dd>{format(means?.sd)}</dd>
        </dl>
    );
}

function Experiment({ state, update, seed, redraw, playback, onChange }: Props & Pick<PopulationProps, 'onChange'>) {
    const { step, weights } = state;
    const comparison = step === 3;
    const statistic = comparison ? 'mean' : state.statistic;
    const shown = comparison ? COMPARISON_DRAWS : Math.min(playback.revealed, DRAWS);
    const capacity = shown <= COMPARISON_DRAWS ? COMPARISON_DRAWS : DRAWS;
    const latest = shown - 1;
    const n = useDeferredValue(comparison ? state.n : state.manySize);
    const shape = useDeferredValue(weights);
    const population = useMemo(() => catPopulation(shape), [shape]);
    const samples = useMemo(() => sampleCats(shape, seed, n, capacity), [shape, seed, n, capacity]);
    const values = useMemo(() => catStatistics(samples, statistic), [samples, statistic]);
    const running = useRef(new RunningMoments());
    const means = useMemo(
        () => (statistic === 'mean' ? running.current.of(values, shown) : undefined),
        [statistic, values, shown],
    );
    const sample =
        !comparison && shown
            ? {
                  values: samples.values.subarray(latest * n, shown * n),
                  average: statistic === 'mean' ? samples.means[latest] : undefined,
              }
            : undefined;
    const curve = useMemo(
        () => (comparison ? meanCurve(population.moments, n, values) : undefined),
        [comparison, population, n, values],
    );
    const domain = useMemo((): [number, number] => {
        if (curve) return [curve.xs[0], curve.xs[curve.xs.length - 1]];
        return [0, Math.max(1, Math.ceil(values.reduce((max, x) => Math.max(max, x), 0)))];
    }, [curve, values]);
    const units = useUnits();
    const distance = measurement(units, 'km');
    const variance = statistic === 'variance';
    const resolution = {
        mean: KM / n,
        variance: undefined,
        median: n % 2 === 0 ? KM / 2 : KM,
        maximum: KM,
    }[statistic];
    const result = measurement(units, variance ? 'km²' : 'km');
    const unit = result.symbol;
    const display = (value: number, digits = 2) => axis.format(result.value(value), digits) + ' ' + unit;
    const dark = usePrefersDark();
    const markers: Marker[] = [];
    if (statistic === 'mean') {
        const { mean } = population.moments;
        markers.push({ value: mean, label: 'μ = ' + distance.number(mean, 4), tone: 'gold' });
        if (means) {
            markers.push({
                value: means.mean,
                label: 'Avg = ' + distance.number(means.mean, 4),
                tone: 'ink',
                dashed: true,
            });
        }
    }
    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <PopulationDetails key={step}>
                <PopulationEditor weights={weights} onChange={onChange} sample={sample} />
            </PopulationDetails>
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    min={comparison ? 1 : 2}
                    max={comparison ? 200 : 50}
                    log={comparison}
                    value={comparison ? state.n : state.manySize}
                    presets={comparison ? [1, 5, 10, 30, 100, 200] : [2, 5, 10, 25, 50]}
                    onChange={(size) => {
                        if (comparison) update({ n: size });
                        else if (size !== state.manySize) {
                            playback.reset();
                            update({ manySize: size });
                        }
                    }}
                />
            </div>
            {!comparison && (
                <>
                    <div className={row}>
                        <Choices
                            label="Statistic"
                            selected={statistic}
                            options={options}
                            onSelect={(key) => update({ statistic: options.find((o) => o.key === key)!.key })}
                        />
                    </div>
                    <div className={row}>
                        <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={shown === DRAWS}
                            onClick={playback.playing ? playback.pause : playback.play}
                        >
                            {playback.playing ? 'Pause' : 'Play'}
                        </button>
                        {[1, 100, 1000, 10_000, DRAWS].map((k) => (
                            <button
                                type="button"
                                className="btn btn-sm"
                                key={k}
                                disabled={shown === DRAWS}
                                onClick={() => playback.add(Math.min(DRAWS - shown, k))}
                            >
                                {k === 1
                                    ? 'Add 1 sample'
                                    : k === DRAWS
                                      ? 'Show 100,000'
                                      : 'Add ' + k.toLocaleString('en-US')}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                                playback.reset();
                                redraw();
                            }}
                        >
                            Reset
                        </button>
                    </div>
                    <div className={row + ' rounded-xl bg-paper-2 p-2 font-mono text-xs'}>
                        {sample ? (
                            <>
                                <span className="max-h-20 overflow-y-auto">
                                    {Array.from(sample.values, (x) => distance.number(x)).join(', ')} {distance.symbol}
                                </span>
                                <strong>
                                    → {statistic} {display(values[latest], 4)}
                                </strong>
                            </>
                        ) : (
                            <span>—</span>
                        )}
                    </div>
                </>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <LessonText name="cat-distribution" as="h3" className="font-bold">
                    Sampling distribution
                </LessonText>
                <span className="font-mono text-xs text-ink-2">
                    {shown.toLocaleString('en-US')} {shown === 1 ? 'sample' : 'samples'} of {n}
                </span>
            </div>
            {statistic === 'mean' && <MeanSummary populationMean={population.moments.mean} means={means} />}
            <DotPile
                values={values}
                shown={shown}
                received={shown}
                total={Math.max(1, shown)}
                domain={domain}
                center={0}
                curve={curve}
                resolution={resolution}
                unit={unit}
                format={(x, places) => display(x, Math.max(places, distance.factor === 1 ? 0 : 2))}
                digits={2}
                item={{ one: 'sample ' + statistic, many: 'samples' }}
                redrawKey={String(dark)}
                description={'Sampling distribution of the sample ' + statistic + ' in ' + unit}
                markers={markers}
            />
            {comparison && !curve && (
                <LessonText name="cat-constant">
                    Every cat travels the same distance, so every sample has the same mean.
                </LessonText>
            )}
        </div>
    );
}
