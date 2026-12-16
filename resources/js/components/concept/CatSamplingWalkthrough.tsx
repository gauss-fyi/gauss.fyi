import { useDeferredValue, useMemo } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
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

export function CatSamplingWalkthrough(props: Props) {
    const { state, update, playback } = props;
    const experiment = <Experiment {...props} />;
    const steps: Step[] = [
        {
            anchor: 'step-1',
            label: 'One sample',
            title: 'How far do cats travel in a day?',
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
                sample: experiment,
            },
        },
        {
            anchor: 'step-2',
            label: 'Many samples',
            title: 'What is a sampling distribution?',
            figure: null,
            slots: { samples: experiment },
        },
        {
            anchor: 'step-3',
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

function Experiment({ state, update, seed, redraw, playback }: Props) {
    const { step, weights } = state;
    const comparison = step === 2;
    const statistic = step === 1 ? state.statistic : 'mean';
    const shown = step === 0 ? 1 : comparison ? DRAWS : Math.min(playback.revealed, DRAWS);
    const population = useMemo(() => catPopulation(weights), [weights]);
    const latest = shown - 1;
    const batch = step === 0 ? 1 : DRAWS;
    const n = useDeferredValue(comparison ? state.n : FIVE);
    const shape = useDeferredValue(weights);
    const samples = useMemo(() => sampleCats(shape, seed, n, batch), [shape, seed, n, batch]);
    const values = useMemo(() => fiveCatStatistics(samples, statistic), [samples, statistic]);
    const sample =
        !comparison && shown
            ? { values: samples.values.subarray(latest * FIVE, shown * FIVE), average: samples.means[latest] }
            : undefined;
    const curve = useMemo(
        () => (comparison ? meanCurve(population.moments, n, values) : undefined),
        [comparison, population, n, values],
    );
    const domain = useMemo((): [number, number] => {
        if (curve) return [curve.xs[0], curve.xs[curve.xs.length - 1]];
        return [0, Math.max(1, Math.ceil(Math.max(...values)))];
    }, [curve, values]);
    const unit = statistic === 'variance' ? 'km²' : 'km';
    const dark = usePrefersDark();
    const changePopulation = (next: number[]) => {
        playback.reset();
        if (step === 0) playback.add(1);
        update({ weights: next });
    };
    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <LessonText as="h3" name="cat-population" className="font-bold">
                        Population · km per day
                    </LessonText>
                    <span className="font-mono text-xs text-ink-2">{(100 * population.zero).toFixed(1)}% at 0 km</span>
                </div>
                <PopulationChart
                    population={axis}
                    discrete
                    heights={weights}
                    onChange={changePopulation}
                    moments={population.moments}
                    sample={sample && statistic !== 'mean' ? { values: sample.values } : sample}
                    height={step === 0 ? 220 : 175}
                    description="Daily distance outdoors per cat in kilometers. Each orange dot represents one sampled cat."
                />
            </div>
            <div className={row + ' text-sm text-ink-2'}>
                {comparison ? (
                    SHAPES.map(({ id, label }) => (
                        <button
                            className="btn btn-sm"
                            type="button"
                            key={id}
                            onClick={() => changePopulation(shapeHeights(id, weights.length))}
                        >
                            {label}
                        </button>
                    ))
                ) : (
                    <LessonText as="span" name="cat-draw">
                        Drag across the graph to reshape the population.
                    </LessonText>
                )}
                <button className="btn btn-sm" type="button" onClick={() => changePopulation(CAT_WEIGHTS)}>
                    Restore population
                </button>
            </div>
            {step === 0 && sample && (
                <>
                    <div className="@container rounded-2xl bg-paper-2 px-2 py-3 text-center">
                        <LessonText as="h3" name="cat-average" className="text-sm font-bold">
                            Mean distance for five cats
                        </LessonText>
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-1 gap-y-2 text-[min(1.1rem,4.8cqw)]">
                            <Tex>{String.raw`\displaystyle\bar{x}=\frac{${Array.from(sample.values).join('+')}}{5}`}</Tex>
                            <Tex>{String.raw`=${axis.format(sample.average)}\text{ km}`}</Tex>
                        </div>
                    </div>
                    <div className={row}>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => {
                                redraw();
                                playback.reset();
                                playback.add(1);
                            }}
                        >
                            Draw another sample
                        </button>
                    </div>
                </>
            )}
            {step === 1 && (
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
                                <span>{Array.from(sample.values).join(', ')} km</span>
                                <strong>
                                    → {statistic} {axis.format(values[latest], 4)} {unit}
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
            {step !== 0 && (
                <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <LessonText name="cat-distribution" as="h3" className="font-bold">
                            Sampling distribution
                        </LessonText>
                        <span className="font-mono text-xs text-ink-2">
                            {shown.toLocaleString('en-US')} {shown === 1 ? 'sample' : 'samples'} of{' '}
                            {comparison ? n : FIVE}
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
                        digits={2}
                        item={{ one: 'sample ' + statistic, many: 'samples' }}
                        redrawKey={String(dark)}
                        description={'Sampling distribution of the sample ' + statistic + ' in ' + unit}
                        markers={
                            comparison
                                ? [
                                      {
                                          value: population.moments.mean,
                                          label: 'μ = ' + axis.format(population.moments.mean),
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
                </>
            )}
        </div>
    );
}
