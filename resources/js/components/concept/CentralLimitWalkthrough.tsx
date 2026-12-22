import { useMemo } from 'react';
import { Choices } from '@/components/controls/Choices';
import { Histogram } from '@/components/viz/Histogram';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { useUnits } from '@/hooks/useUnits';
import { CAT_WEIGHTS, catPopulation, catStatistics, withIndoorCats } from '@/lib/catSampling';
import { measurement } from '@/lib/units';
import { catAxis } from './CatPopulation';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

const weights = withIndoorCats(CAT_WEIGHTS);
const { moments } = catPopulation(weights);
const sizes = [2, 5, 10, 20, 50, 100];
const counts = [100, 1000, 10_000];
const z = Array.from({ length: 201 }, (_, i) => i / 20 - 4);
const bell = { z, density: z.map((x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)) };
const options = (values: number[]) => values.map((v) => ({ key: String(v), label: v.toLocaleString('en-US') }));

export function centralLimitState(saved: unknown) {
    const { size, count } = (saved ?? {}) as Record<string, number>;
    return { size: sizes.includes(size) ? size : 2, count: counts.includes(count) ? count : 1000 };
}

type State = ReturnType<typeof centralLimitState>;
interface Props {
    state: State;
    seed: number;
    update: (state: State) => void;
    redraw: () => void;
}

function Experiment({ state, seed, update, redraw }: Props) {
    const { size, count } = state;
    const se = moments.sd / Math.sqrt(size);
    const distance = measurement(useUnits(), 'km');
    const { standardized, zeros } = useMemo(() => {
        const means = catStatistics(weights, seed, size, 'mean', 0, count);
        const zeros = means.reduce((sum, mean) => sum + Number(mean === 0), 0);
        return { standardized: means.map((mean) => (mean - moments.mean) / se), zeros };
    }, [seed, size, count, se]);
    const row = 'flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink';
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className={row}>
                <span>Sample size</span>
                <Choices
                    label="Sample size"
                    options={options(sizes)}
                    selected={String(size)}
                    onSelect={(value) => update({ ...state, size: Number(value) })}
                />
            </div>
            <div className={row}>
                <span>Number of samples</span>
                <Choices
                    label="Number of samples"
                    options={options(counts)}
                    selected={String(count)}
                    onSelect={(value) => update({ ...state, count: Number(value) })}
                />
            </div>
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-ink-2">
                <span className="flex items-center gap-2">
                    <span className="size-3 rounded-sm bg-series-1" />
                    Standardized means
                </span>
                <span className="flex items-center gap-2">
                    <span className="h-0.5 w-5 bg-series-2" />
                    Standard normal curve
                </span>
            </div>
            <Histogram
                values={standardized}
                count={count}
                domain={[-4, 6]}
                bins={50}
                curve={{ mean: 0, sd: 1 }}
                bell={bell}
                height={270}
                label="Standard errors from the population mean"
                description={`Standardized means of ${count} samples of ${size} cats compared with the standard normal curve.`}
            />
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl bg-paper-2 p-3 text-sm text-ink">
                <LessonText as="span" name="clt-zero-means">
                    Samples with a mean of zero{' '}
                    <>
                        <strong className="font-mono">
                            {zeros.toLocaleString('en-US')} ({(100 * zeros) / count}%)
                        </strong>
                    </>
                </LessonText>
                <LessonText as="span" name="clt-se">
                    Standard error{' '}
                    <>
                        <strong className="font-mono">{distance.format(se, 3)}</strong>
                    </>
                </LessonText>
                <button type="button" className="btn btn-sm" onClick={redraw}>
                    Simulate again
                </button>
            </div>
        </div>
    );
}

export function CentralLimitWalkthrough(props: Props) {
    const distance = measurement(useUnits(), 'km');
    return (
        <Walkthrough
            current={0}
            onChange={() => {}}
            steps={[
                {
                    label: 'Sample means',
                    title: 'What happens as the sample size increases?',
                    figure: null,
                    slots: {
                        population: (
                            <div>
                                <LessonText as="h3" name="clt-population" className="font-bold text-ink">
                                    Daily distance outdoors per cat (<>{distance.symbol}</>)
                                </LessonText>
                                <PopulationChart
                                    discrete
                                    population={{ ...catAxis, format: distance.number }}
                                    heights={weights}
                                    moments={moments}
                                    height={150}
                                    description="Daily distance outdoors in the simulated village. Sixty percent of cats stay indoors."
                                />
                            </div>
                        ),
                        experiment: <Experiment {...props} />,
                    },
                },
            ]}
        />
    );
}
