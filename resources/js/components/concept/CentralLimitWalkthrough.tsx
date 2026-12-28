import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { DotPile } from '@/components/viz/DotPile';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { usePrefersDark, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { usePlayback } from '@/hooks/usePlayback';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { DEFAULT_SEED, RunningMoments, parseSeed, randomSeed } from '@/lib/examples';
import { SHAPES, cleanHeight, parseHeights, shapeHeights } from '@/lib/populations';
import { seeded } from '@/lib/spread';
import {
    caseState,
    homeShares,
    lotteryChances,
    lotteryPeople,
    lotteryYears,
    normalPopulation,
    sampleCount,
} from '@/lib/centralLimitCases';
import { Cauchy, Groups } from './CentralLimitCasesWalkthrough';
import {
    CommuteExample,
    CompareMeans,
    CompareStandardErrors,
    LotteryExample,
    sampleSizes as sizes,
    standardizationSizes,
    SampleMeanScale,
} from './CentralLimitComparisons';
import { LessonText } from './LessonText';
import { Prose } from './Prose';
import { Walkthrough } from './Walkthrough';

const bins = 48;
const population = { lo: 0, hi: 100, digits: 2, format: (x: number, places = 2) => x.toFixed(places) };
const rightSkewed = Array.from({ length: bins }, (_, i) => cleanHeight((1 + i / 4) ** -1.5));
const presets = [
    { label: 'Right-skewed', weights: rightSkewed },
    { label: 'Left-skewed', weights: rightSkewed.toReversed() },
    ...SHAPES.map(({ id, label }) => ({ label, weights: shapeHeights(id, bins) })),
];
const heavyRight = Array.from({ length: bins }, (_, i) => (1 + i / 4) ** -3);
const skews = [
    { label: 'Heavy right skew', weights: heavyRight },
    { label: 'Moderate right skew', weights: rightSkewed },
    { label: 'Moderate left skew', weights: rightSkewed.toReversed() },
    { label: 'Heavy left skew', weights: heavyRight.toReversed() },
];
const bimodal = shapeHeights('humps', bins);
const bell = Array.from({ length: bins }, (_, i) => {
    const x = population.lo + ((i + 0.5) * (population.hi - population.lo)) / bins;
    return Math.exp(-0.5 * ((x - normalPopulation.mean) / normalPopulation.sd) ** 2);
});
const counts = [1000, 10_000, 1_000_000, 10_000_000];
const number = (n: number) => n.toLocaleString('en-US');
const options = (values: number[]) => values.map((v) => ({ key: String(v), label: number(v) }));
const row = 'flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink';
const panel = 'flex flex-col gap-3 rounded-2xl border border-rule p-3 text-sm text-ink sm:p-4';
const formula = 'overflow-x-auto text-center text-ink';

export function randomPopulation(seed: number) {
    const random = seeded(seed);
    const weights = Array.from({ length: bins }, () => cleanHeight(random() ** 3));
    weights[Math.floor(random() * bins)] = 1;
    return weights;
}

type State = ReturnType<typeof centralLimitState>;

export function centralLimitState(saved: unknown) {
    const s = (saved ?? {}) as Record<string, unknown>;
    const { size = 100, count = 10_000, weights } = s;
    const validSize = (value: unknown, fallback: number) => sizes.find((n) => n === value) ?? fallback;
    const savedShape =
        s.shape === 'Left-skewed' ? 'Moderate left skew' : s.shape === 'Right-skewed' ? 'Moderate right skew' : s.shape;
    return {
        ...caseState(s),
        exampleSeed: s.exampleSeed == null ? null : parseSeed(s.exampleSeed),
        step: typeof s.step === 'number' && Number.isInteger(s.step) && s.step >= 0 && s.step < 5 ? s.step : 0,
        normalCount: sampleCount(s.normalCount, 1000),
        normalSize: validSize(s.normalSize ?? (s.shape === 'Normal' ? s.shapeSize : null), 1),
        normalSeed: s.normalSeed == null ? null : parseSeed(s.normalSeed),
        shape: skews.find(({ label }) => label === savedShape)?.label ?? skews[0].label,
        shapeSize: validSize(s.shape === 'Normal' || s.shape === 'Two humps' ? null : s.shapeSize, 5),
        skewCount: sampleCount(s.skewCount),
        skewSeed: s.skewSeed == null ? null : parseSeed(s.skewSeed),
        bimodalSize: validSize(s.bimodalSize ?? (s.shape === 'Two humps' ? s.shapeSize : null), 5),
        bimodalCount: sampleCount(s.bimodalCount),
        bimodalSeed: s.bimodalSeed == null ? null : parseSeed(s.bimodalSeed),
        homePercent: homeShares.find((share) => share === s.homePercent) ?? 25,
        commuteSize: validSize(s.commuteSize, 5),
        commuteCount: sampleCount(s.commuteCount),
        commuteSeed: s.commuteSeed == null ? null : parseSeed(s.commuteSeed),
        lotteryChance: lotteryChances.find((p) => p === s.lotteryChance) ?? lotteryChances[0],
        lotteryYears: lotteryYears.find((n) => n === s.lotteryYears) ?? 80,
        lotteryPeople: lotteryPeople.find((n) => n === s.lotteryPeople) ?? 1_000_000,
        lotterySeed: s.lotterySeed == null ? null : parseSeed(s.lotterySeed),
        lotteryZ: s.lotteryZ === true,
        varianceSize: standardizationSizes.find((n) => n === s.varianceSize) ?? standardizationSizes[0],
        scaleSize: standardizationSizes.find((n) => n === s.scaleSize) ?? standardizationSizes[0],
        size: validSize(size, 100),
        count: counts.find((n) => n === count) ?? 10_000,
        weights: parseHeights(weights, bins) ?? randomPopulation(DEFAULT_SEED),
    };
}

interface Props {
    state: State;
    seed: number;
    update: (state: State) => void;
    redraw: () => void;
}

interface Example {
    id: number;
    values: Float64Array;
    sum: number;
}

function SampleList({ samples, select }: { samples: Example[]; select: (index: number) => void }) {
    const [open, setOpen] = useState<number | null>(null);
    return (
        <div className="divide-y divide-rule">
            {samples.map(({ id, values }, index) => {
                const expanded = open === index;
                return (
                    <div key={id} className={index === samples.length - 1 ? 'border-dashed' : ''}>
                        <button
                            type="button"
                            aria-expanded={expanded}
                            className="flex w-full items-center gap-2 py-2 text-left hover:text-series-1 aria-expanded:text-series-1"
                            onClick={() => {
                                setOpen(expanded ? null : index);
                                if (!expanded) select(index);
                            }}
                        >
                            <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                            <span className="shrink-0 font-semibold">Sample {number(id)}</span>
                            <span className="ml-auto truncate font-mono text-xs text-ink-2">
                                {Array.from(values.subarray(0, 5), (v) => v.toFixed(3)).join(', ')}
                                {values.length > 5 && ', …'}
                            </span>
                        </button>
                        {expanded && (
                            <ol
                                aria-label={`Values in sample ${number(id)}`}
                                className="mb-2 grid max-h-52 grid-cols-2 gap-x-3 overflow-y-auto rounded-xl bg-paper-2 p-2 font-mono text-xs sm:grid-cols-4"
                            >
                                {Array.from(values, (value, i) => (
                                    <li key={i} className="flex justify-between gap-1 py-1">
                                        <span className="text-ink-3">{i + 1}.</span>
                                        {value.toFixed(4)}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function Means({
    samples,
    selected,
    select,
}: {
    samples: Example[];
    selected: number;
    select: (index: number) => void;
}) {
    return (
        <table
            className="w-full text-right text-xs tabular-nums text-ink min-[410px]:text-sm"
            aria-label="Sample means"
        >
            <thead>
                <tr className="text-ink-2">
                    <th className="text-left">Sample #</th>
                    <th>Sum</th>
                    <th>
                        Mean (<Tex>{String.raw`\bar x`}</Tex>)
                    </th>
                </tr>
            </thead>
            <tbody className="font-mono">
                {samples.map(({ id, sum, values }, i) => {
                    const mean = sum / values.length;
                    return (
                        <tr
                            key={id}
                            className={`border-t border-rule ${i === samples.length - 1 ? 'border-dashed' : ''} ${i === selected ? 'bg-series-1/10 font-semibold' : ''}`}
                        >
                            <th className="text-left">
                                <button
                                    type="button"
                                    aria-label={`Use sample ${number(id)}`}
                                    aria-pressed={i === selected}
                                    className="min-w-7 py-2 text-left underline decoration-rule decoration-2 underline-offset-4 hover:decoration-series-1"
                                    onClick={() => select(i)}
                                >
                                    {number(id)}
                                </button>
                            </th>
                            <td>{sum.toFixed(3)}</td>
                            <td>{mean.toFixed(4)}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

const domain: [number, number] = [-4, 4];
const xs = Float64Array.from({ length: 201 }, (_, i) => i / 25 - 4);
const curve = { xs, density: xs.map((x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)), mean: 0, sd: 1 };

type Comparison = 'waiting' | 'hidden' | 'visible';

function Plot({
    state,
    seed,
    mu,
    se,
    compare,
    setComparison,
}: Pick<Props, 'state' | 'seed'> & {
    mu: number;
    se: number;
    compare: boolean;
    setComparison: (status: Comparison) => void;
}) {
    const { size, count, weights } = state;
    const { values, received, error } = useDraws(
        {
            kind: 'sample-z',
            lo: population.lo,
            hi: population.hi,
            weights,
            sampleSize: size,
            center: mu,
            standardError: se,
        },
        count,
        seed,
    );
    const motion = !usePrefersReducedMotion();
    const dark = usePrefersDark();
    const playback = usePlayback(received, count, false, 2, 0);
    const shown = Math.min(received, playback.revealed);
    const finished = shown === count;
    const running = useMemo(() => new RunningMoments(), []);
    const summary = useMemo(() => running.of(values, shown), [running, values, shown]);
    const showCurve = finished && compare;
    useEffect(() => {
        setComparison(finished ? 'hidden' : 'waiting');
    }, [finished, setComparison]);
    const start = () => {
        if (finished) {
            playback.reset();
            setComparison('hidden');
        }
        if (motion) playback.play();
        else playback.showAll();
    };
    return (
        <div className={panel}>
            <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-series-1" />
                        Standardized means
                    </span>
                    {showCurve && (
                        <span className="flex items-center gap-1.5">
                            <span className="h-0.5 w-4 bg-series-2" />
                            Standard normal
                        </span>
                    )}
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold sm:text-sm">Sample #{number(shown)}</span>
            </div>
            <DotPile
                values={values}
                received={received}
                shown={shown}
                total={Math.max(200, shown)}
                center={0}
                item={{ one: 'sample', many: 'samples' }}
                redrawKey={`${seed}:${dark}`}
                domain={domain}
                fixedAxis
                plain
                spread={1}
                curve={showCurve ? curve : undefined}
                markers={showCurve ? [{ value: curve.mean, label: 'Mean = 0', tone: 'gold' }] : undefined}
                bracket={showCurve ? { from: curve.mean, to: curve.mean + curve.sd, label: '1 SD' } : undefined}
                showLatest={!finished}
                unit=""
                digits={2}
                description={`Standardized means of ${number(shown)} samples of size ${size}${showCurve ? ' compared with the standard normal distribution, mean 0 and one standard deviation from 0 to 1' : ''}`}
            />
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 rounded-xl bg-paper-2 py-2 tabular-nums">
                <span>
                    Simulated mean <strong>{summary?.mean.toFixed(4) ?? '—'}</strong>
                </span>
                <span>
                    Simulated SD <strong>{summary?.sd?.toFixed(4) ?? '—'}</strong>
                </span>
            </div>
            {error ? (
                <div role="alert">{error}</div>
            ) : (
                <>
                    {received < count && (
                        <div role="status" className="text-center tabular-nums">
                            Calculated {number(received)} of {number(count)} means
                        </div>
                    )}
                    <div className={row}>
                        <button
                            className="btn btn-primary"
                            type="button"
                            disabled={!received || (playback.revealed === count && !finished)}
                            onClick={playback.playing ? playback.pause : start}
                        >
                            {finished ? 'Plot again' : playback.playing ? 'Pause' : shown ? 'Resume' : 'Plot'}
                        </button>
                        {shown > 0 && !finished && (
                            <button
                                className="btn"
                                type="button"
                                onClick={playback.showAll}
                                disabled={playback.revealed === count}
                            >
                                Show all
                            </button>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

function useMoments(weights: number[]) {
    const stats = useStats();
    const moments = useMemo(() => {
        if (!stats) return;
        const [mean, sd, skewness] = stats.population_moments(population.lo, population.hi, Float64Array.from(weights));
        return { mean, sd, skewness };
    }, [stats, weights]);
    return moments;
}

function CltPopulation({ weights, onChange }: { weights: number[]; onChange: (weights: number[]) => void }) {
    const moments = useMoments(weights);
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div
                role="group"
                aria-label="Population shape presets"
                className="flex items-center justify-center-safe gap-1.5 overflow-x-auto p-1 text-sm font-semibold whitespace-nowrap text-ink [&>button]:shrink-0"
            >
                <button className="btn btn-sm" type="button" onClick={() => onChange(randomPopulation(randomSeed()))}>
                    Random shape
                </button>
                {presets.map((preset) => (
                    <button
                        type="button"
                        key={preset.label}
                        aria-pressed={preset.weights.every((h, i) => h === weights[i])}
                        className="rounded-full border-2 border-rule px-2 py-1.5 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                        onClick={() => onChange(preset.weights)}
                    >
                        {preset.label}
                    </button>
                ))}
            </div>
            <LessonText name="clt-draw" className="text-center text-sm">
                Drag across the graph to reshape the population.
            </LessonText>
            <PopulationChart
                population={population}
                heights={weights}
                moments={moments}
                onChange={onChange}
                description="Population distribution from 0 to 100"
                height={210}
            />
            <div className="flex flex-wrap justify-evenly gap-2 rounded-2xl bg-paper-2 p-3 text-sm tabular-nums">
                <span>
                    Population mean <strong className="text-ink">μ = {moments?.mean.toFixed(4) ?? '—'}</strong>
                </span>
                <span>
                    Population standard deviation{' '}
                    <strong className="text-ink">σ = {moments?.sd.toFixed(4) ?? '—'}</strong>
                </span>
            </div>
        </div>
    );
}

export function CentralLimitWalkthrough({ state, seed, update, redraw }: Props) {
    const { size, count, weights } = state;
    const stats = useStats();
    const [stage, setStage] = useState<'ready' | 'drawn' | 'means'>('ready');
    const [selected, select] = useState(0);
    const [comparison, setComparison] = useState<Comparison>('waiting');
    const drawn = stage !== 'ready';
    const calculated = stage === 'means';
    const change = (patch: Partial<State>) => {
        if (patch.size === size || patch.count === count || patch.weights === weights) return;
        setStage('ready');
        setComparison('waiting');
        select(0);
        update({ ...state, ...patch });
    };
    const draw = () => {
        if (drawn) redraw();
        setComparison('waiting');
        select(0);
        setStage('drawn');
    };
    const moments = useMoments(weights);
    // The worker uses the same seed and sample indices. Only the samples we inspect need their raw observations in memory.
    const samples = useMemo(() => {
        if (!stats || !drawn) return [];
        return [1, 2, 3, 4, count].map((id) => {
            const values = stats.draw_sample(
                population.lo,
                population.hi,
                Float64Array.from(weights),
                size,
                id - 1,
                seed,
            );
            return { id, values, sum: values.reduce((sum, v) => sum + v, 0) };
        });
    }, [stats, drawn, size, count, weights, seed]);
    const current = samples[selected];
    const mu = moments?.mean ?? 0;
    const se = (moments?.sd ?? 0) / Math.sqrt(size);
    const mean = current ? current.sum / size : 0;
    const slots = {
        population: <CltPopulation weights={weights} onChange={(weights) => change({ weights })} />,
        samples: (
            <div className={panel}>
                <div className={row}>
                    Sample size{' '}
                    <Choices
                        label="Sample size"
                        options={options(sizes)}
                        selected={String(size)}
                        onSelect={(value) => change({ size: Number(value) })}
                    />
                </div>
                <div className={row}>
                    Number of samples{' '}
                    <Choices
                        label="Number of samples"
                        options={options(counts)}
                        selected={String(count)}
                        onSelect={(value) => change({ count: Number(value) })}
                    />
                </div>
                <button className="btn btn-primary self-center" type="button" disabled={!moments} onClick={draw}>
                    {drawn ? 'Draw again' : 'Draw samples'}
                </button>
                {drawn && (
                    <>
                        <div role="status" className="text-center text-ink-2">
                            {number(count)} samples × {size} observations = {number(size * count)} observations
                        </div>
                        <SampleList key={seed} samples={samples} select={select} />
                    </>
                )}
            </div>
        ),
        means: calculated ? (
            <div className="flex min-w-0 flex-col gap-2">
                <Means samples={samples} selected={selected} select={select} />
                <div className="text-center text-sm font-semibold text-ink">Sample {number(current.id)}</div>
                <Tex
                    display
                    className={formula}
                >{String.raw`\bar x = \frac{${current.sum.toFixed(3)}}{${size}} \approx ${mean.toFixed(4)}`}</Tex>
            </div>
        ) : (
            <button
                className="btn btn-primary self-center"
                type="button"
                disabled={!drawn}
                onClick={() => setStage('means')}
            >
                Calculate means
            </button>
        ),
        standardError: moments && (
            <div className="rounded-2xl bg-paper-2 px-2 py-3 text-center text-sm text-ink">
                Population standard deviation <strong>σ = {moments.sd.toFixed(4)}</strong>
                <Tex
                    display
                    className={formula}
                >{String.raw`\mathrm{SE} = \frac{\sigma}{\sqrt{n}} \approx \frac{${moments.sd.toFixed(4)}}{\sqrt{${size}}} \approx ${se.toFixed(4)}`}</Tex>
            </div>
        ),
        standardize: (
            <div className="text-center text-sm font-semibold text-ink">
                {calculated && <>Sample {number(current.id)}</>}
                <Tex display className={formula}>{String.raw`z = \frac{\bar{x}-\mu}{\mathrm{SE}}`}</Tex>
                {calculated && (
                    <Tex
                        display
                        className={formula}
                    >{String.raw`\approx \frac{${mean.toFixed(4)}-${mu.toFixed(4)}}{${se.toFixed(4)}} \approx ${((mean - mu) / se).toFixed(4)}`}</Tex>
                )}
            </div>
        ),
        plot: calculated && (
            <Plot
                state={state}
                seed={seed}
                mu={mu}
                se={se}
                compare={comparison === 'visible'}
                setComparison={setComparison}
            />
        ),
        compare: (
            <button
                type="button"
                className="btn self-center"
                onClick={() => setComparison(comparison === 'visible' ? 'hidden' : 'visible')}
            >
                {comparison === 'visible' ? 'Hide normal curve' : 'Show normal curve'}
            </button>
        ),
    };
    const patch = (changes: Partial<State>) => update({ ...state, ...changes });
    const exampleSeed = state.exampleSeed ?? seed;
    const resample = () => patch({ exampleSeed: randomSeed() });
    const cases = { state, seed: exampleSeed, update: patch, redraw: resample };
    const scalePlot = (key: 'scaleSize' | 'varianceSize') =>
        stats && (
            <SampleMeanScale
                key={key}
                stats={stats}
                size={state[key]}
                select={(size) => patch({ [key]: size, exampleSeed: randomSeed() })}
                seed={exampleSeed}
                standardized={key === 'scaleSize'}
            />
        );
    const drawCommute = (changes: Partial<State>) => patch({ ...changes, commuteSeed: randomSeed() });
    const drawErrors = (changes: Partial<State>) => patch({ ...changes, villageSeed: randomSeed() });
    const drawLottery = (changes: Partial<State>) => patch({ ...changes, lotterySeed: randomSeed() });
    const skew = skews.find((item) => item.label === state.shape)!;
    const comparisonPanel = (
        label: string,
        sizeKey: 'normalSize' | 'shapeSize' | 'bimodalSize',
        example: 'normal' | 'skew' | 'bimodal',
        weights?: number[],
        controls?: ReactNode,
    ) => (
        <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-3">
            {controls}
            <PopulationChart
                population={population}
                heights={weights ?? bell}
                description={controls ? skew.label + ' population' : label}
                height={140}
            />
            {stats && (
                <CompareMeans
                    stats={stats}
                    size={state[sizeKey]}
                    seed={state[`${example}Seed`] ?? seed}
                    weights={weights}
                    count={state[`${example}Count`]}
                    select={(size) => patch({ [sizeKey]: size, [`${example}Seed`]: randomSeed() })}
                    selectCount={(count) => patch({ [`${example}Count`]: count, [`${example}Seed`]: randomSeed() })}
                    redraw={() => patch({ [`${example}Seed`]: randomSeed() })}
                />
            )}
        </div>
    );
    const lastWidget = !drawn ? 'samples' : !calculated ? 'means' : comparison === 'waiting' ? 'plot' : null;
    return (
        <Walkthrough
            current={state.step}
            onChange={(step) => patch({ step })}
            steps={[
                {
                    anchor: 'sample-means',
                    label: 'Sample means',
                    title: 'What does the Central Limit Theorem tell us?',
                    figure: null,
                    slots,
                    renderBody: (text) => {
                        // Use the widget boundaries so the surrounding headings and paragraphs can be freely edited.
                        const boundary = lastWidget && text.match(new RegExp('\\{\\{\\s*' + lastWidget + '\\s*\\}\\}'));
                        const visible = boundary ? text.slice(0, boundary.index! + boundary[0].length) : text;
                        return <Prose text={visible} slots={slots} />;
                    },
                },
                {
                    anchor: 'population-shape',
                    previousAnchor: ['sample-size', 'skewed-populations'],
                    label: 'Population shape & N',
                    title: 'Relationship between population shape and sample size',
                    figure: null,
                    slots: {
                        normal: comparisonPanel('Normal population', 'normalSize', 'normal'),
                        skewed: comparisonPanel(
                            'Skewed population',
                            'shapeSize',
                            'skew',
                            skew.weights,
                            <div className="flex justify-center text-ink [&>[role=radiogroup]]:grid [&>[role=radiogroup]]:grid-cols-2 sm:[&>[role=radiogroup]]:grid-cols-4">
                                <Choices
                                    label="Population skew"
                                    selected={state.shape}
                                    options={skews.map(({ label }) => ({ key: label, label }))}
                                    onSelect={(shape) => patch({ shape, skewSeed: randomSeed() })}
                                />
                            </div>,
                        ),
                        bimodal: comparisonPanel('Bimodal population', 'bimodalSize', 'bimodal', bimodal),
                        commute: stats && (
                            <CommuteExample
                                stats={stats}
                                size={state.commuteSize}
                                count={state.commuteCount}
                                homePercent={state.homePercent}
                                seed={state.commuteSeed ?? seed}
                                select={(commuteSize) => drawCommute({ commuteSize })}
                                selectCount={(commuteCount) => drawCommute({ commuteCount })}
                                selectHome={(homePercent) => drawCommute({ homePercent })}
                                redraw={() => drawCommute({})}
                            />
                        ),
                        rare: stats && (
                            <LotteryExample
                                stats={stats}
                                seed={state.lotterySeed ?? seed}
                                dailyWinChance={state.lotteryChance}
                                selectChance={(lotteryChance) => drawLottery({ lotteryChance })}
                                years={state.lotteryYears}
                                people={state.lotteryPeople}
                                standardized={state.lotteryZ}
                                selectYears={(lotteryYears) => drawLottery({ lotteryYears })}
                                selectPeople={(lotteryPeople) => drawLottery({ lotteryPeople })}
                                setStandardized={(lotteryZ) => patch({ lotteryZ })}
                                redraw={() => drawLottery({})}
                            />
                        ),
                        village: stats && (
                            <div
                                role="group"
                                aria-label="Standard error comparison"
                                className="flex min-w-0 flex-col gap-3"
                            >
                                <PopulationChart
                                    population={population}
                                    heights={heavyRight}
                                    description="Heavy right skew population"
                                    height={140}
                                />
                                <CompareStandardErrors
                                    stats={stats}
                                    weights={heavyRight}
                                    size={state.village}
                                    count={state.villageCount}
                                    seed={state.villageSeed ?? seed}
                                    select={(village) => drawErrors({ village })}
                                    selectCount={(villageCount) => drawErrors({ villageCount })}
                                    redraw={() => drawErrors({})}
                                />
                            </div>
                        ),
                    },
                },
                {
                    anchor: 'standard-normal',
                    blockKey: 'step-4',
                    label: 'Why standard normal?',
                    title: 'Why do we standardize the sample means?',
                    figure: null,
                    slots: { raw: scalePlot('scaleSize') },
                },
                {
                    anchor: 'finite-variance',
                    blockKey: 'step-5',
                    previousAnchor: 'heavy-tails',
                    label: 'Why finite variance?',
                    title: 'Why does the Central Limit Theorem require finite variance?',
                    figure: null,
                    slots: { variance: scalePlot('varianceSize'), cauchy: <Cauchy {...cases} /> },
                },
                {
                    anchor: 'dependent-observations',
                    blockKey: 'step-6',
                    label: 'Dependent observations',
                    title: 'What if observations within a group are correlated?',
                    figure: null,
                    slots: { groups: stats && <Groups {...cases} stats={stats} /> },
                },
            ]}
        />
    );
}
