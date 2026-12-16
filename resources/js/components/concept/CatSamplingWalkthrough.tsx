import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { useDeferredValue, useMemo } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { CritterIcon } from '@/components/viz/Critters';
import { CatTrail } from '@/components/viz/CatTrail';
import { DotPile } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import type { Playback } from '@/hooks/usePlayback';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import {
    CAT_WEIGHTS,
    DRAWS,
    FIVE,
    KM,
    MAX_KM,
    STATISTICS,
    catPopulation,
    fiveCatStatistics,
    meanCurve,
    oneCatSample,
    sampleCats,
    type parseCatState,
} from '@/lib/catSampling';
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
        update({ weights, sampleSeed: -1 });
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

function SingleSample({ state, update }: Pick<Props, 'state' | 'update'>) {
    const { weights, sampleSize, sampleSeed } = state;
    const distance = measurement(useUnits(), 'km');
    const sample = sampleSeed < 0 ? undefined : oneCatSample(weights, sampleSeed, sampleSize);
    const format = (value: number) => distance.value(value).toFixed(2) + ' ' + distance.symbol;

    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    value={sampleSize}
                    min={2}
                    max={50}
                    presets={[2, 5, 10, 25, 50]}
                    onChange={(size) => {
                        if (size !== sampleSize) update({ sampleSize: size, sampleSeed: -1 });
                    }}
                />
                <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => update({ sampleSeed: Math.floor(Math.random() * 2 ** 32) })}
                >
                    {sample ? 'Draw another sample' : 'Draw a sample'}
                </button>
            </div>
            <PopulationChart
                population={{ ...axis, format: distance.number }}
                discrete
                heights={weights}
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

function Experiment({ state, update, seed, redraw, playback, onChange }: Props & Pick<PopulationProps, 'onChange'>) {
    const { step, weights } = state;
    const comparison = step === 3;
    const statistic = comparison ? 'mean' : state.statistic;
    const shown = comparison ? DRAWS : Math.min(playback.revealed, DRAWS);
    const latest = shown - 1;
    const n = useDeferredValue(comparison ? state.n : FIVE);
    const shape = useDeferredValue(weights);
    const population = useMemo(() => catPopulation(shape), [shape]);
    const samples = useMemo(() => sampleCats(shape, seed, n, DRAWS), [shape, seed, n]);
    const values = useMemo(() => fiveCatStatistics(samples, statistic), [samples, statistic]);
    const sample =
        !comparison && shown
            ? {
                  values: samples.values.subarray(latest * FIVE, shown * FIVE),
                  average: statistic === 'mean' ? samples.means[latest] : undefined,
              }
            : undefined;
    const curve = useMemo(
        () => (comparison ? meanCurve(population.moments, n, values) : undefined),
        [comparison, population, n, values],
    );
    const domain = useMemo((): [number, number] => {
        if (curve) return [curve.xs[0], curve.xs[curve.xs.length - 1]];
        return [0, Math.max(1, Math.ceil(Math.max(...values)))];
    }, [curve, values]);
    const units = useUnits();
    const distance = measurement(units, 'km');
    const variance = statistic === 'variance';
    const result = measurement(units, variance ? 'km²' : 'km');
    const unit = result.symbol;
    const display = (value: number, digits = 2) => axis.format(result.value(value), digits) + ' ' + unit;
    const dark = usePrefersDark();
    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <PopulationEditor weights={weights} onChange={onChange} sample={sample} />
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
                        {[1, 100, 1000, 10000].map((k) => (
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
                                      ? 'Show 10,000'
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
                                <span>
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
            {comparison && (
                <div className={row}>
                    <NumberControl
                        label="Cats per sample"
                        min={1}
                        max={200}
                        log
                        value={state.n}
                        presets={[1, 5, 10, 30, 100, 200]}
                        onChange={(size) => update({ n: size })}
                    />
                </div>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <LessonText name="cat-distribution" as="h3" className="font-bold">
                    Sampling distribution
                </LessonText>
                <span className="font-mono text-xs text-ink-2">
                    {shown.toLocaleString('en-US')} {shown === 1 ? 'sample' : 'samples'} of {comparison ? n : FIVE}
                </span>
            </div>
            <DotPile
                values={values}
                shown={shown}
                received={shown}
                total={Math.max(1, shown)}
                domain={domain}
                center={0}
                curve={curve}
                resolution={statistic === 'mean' ? KM / n : statistic === 'variance' ? undefined : KM}
                unit={unit}
                format={(x, places) => display(x, Math.max(places, distance.factor === 1 ? 0 : 2))}
                digits={2}
                item={{ one: 'sample ' + statistic, many: 'samples' }}
                redrawKey={String(dark)}
                description={'Sampling distribution of the sample ' + statistic + ' in ' + unit}
                markers={
                    comparison
                        ? [
                              {
                                  value: population.moments.mean,
                                  label: 'μ = ' + distance.number(population.moments.mean),
                                  tone: 'gold',
                              },
                          ]
                        : []
                }
            />
            {comparison && !curve && (
                <LessonText name="cat-constant">
                    Every cat travels the same distance, so every sample has the same mean.
                </LessonText>
            )}
        </div>
    );
}
