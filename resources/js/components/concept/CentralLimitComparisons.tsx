import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react';
import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { grid } from '@/components/viz/chart';
import { LinePlot, type PlotLine } from '@/components/viz/LinePlot';
import { PopulationChart } from '@/components/viz/PopulationChart';
import { SamplingComparison } from '@/components/viz/SamplingComparison';
import { useDraws } from '@/hooks/useSimulation';
import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { KM } from '@/lib/catSampling';
import {
    commutePopulation,
    compareStandardErrors,
    sizes,
    homeShares,
    lotteryChances,
    lotteryEarnings,
    lotteryPeople,
    lotteryYears,
    prize,
    normalPopulation,
    sampleCounts,
} from '@/lib/centralLimitCases';
import { percent } from '@/lib/probability';
import { DistKind, type Stats } from '@/lib/stats';
import type { DrawSource } from '@/workers/protocol';

const standardizationCount = 1_000_000;
const row = 'flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink';
const panel = 'flex min-w-0 flex-col gap-3 rounded-2xl border border-rule p-3 text-sm text-ink sm:p-4';

export const sampleSizes = [1, 2, 5, 10, 20, 50, 100, 1000];

export const standardizationSizes = [5, 10, 50, 100, 1000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000];

export function SampleSize({
    size,
    select,
    options = sampleSizes,
}: {
    size: number;
    options?: number[];
    select: (size: number) => void;
}) {
    return (
        <div className={row}>
            Sample size
            <Choices
                label="Sample size"
                selected={String(size)}
                options={options.map((n) => ({ key: String(n), label: n.toLocaleString('en-US') }))}
                onSelect={(key) => select(Number(key))}
            />
        </div>
    );
}

function Readings({ entries }: { entries: [string, ReactNode][] }) {
    return (
        <dl className="flex flex-wrap justify-evenly gap-3 rounded-xl bg-paper-2 p-3 text-center" aria-live="polite">
            {entries.map(([label, value]) => (
                <div key={label}>
                    <dt className="text-ink-2">{label}</dt>
                    <dd className="mt-1 font-mono font-bold">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function MeanSummary({
    population,
    average,
    unit = '',
    digits = 4,
}: {
    population: number;
    average: number;
    unit?: string;
    digits?: number;
}) {
    const error = average - population;
    const places =
        error === 0 ? digits : Math.min(digits + 3, Math.max(digits, -Math.floor(Math.log10(Math.abs(error)))));
    const format = (value: number) => value.toFixed(places) + (unit ? ' ' + unit : '');
    const sign = error < 0 ? '−' : error > 0 ? '+' : '';
    return (
        <div className="text-sm">
            <Readings
                entries={[
                    ['Population mean (μ)', format(population)],
                    ['Mean of sample means', format(average)],
                    ['Mean error', sign + format(Math.abs(error))],
                ]}
            />
        </div>
    );
}

interface ComparisonProps {
    stats: Stats;
    size: number;
    select: (size: number) => void;
    seed: number;
    redraw: () => void;
}

export function SampleCount({ count, select }: { count: number; select: (count: number) => void }) {
    return (
        <div className={row}>
            Number of samples
            <Choices
                label="Number of samples"
                options={sampleCounts.map((n) => ({ key: String(n), label: n.toLocaleString('en-US') }))}
                selected={String(count)}
                onSelect={(key) => select(Number(key))}
            />
        </div>
    );
}

interface PopulationProps extends ComparisonProps {
    weights?: number[];
    count: number;
    selectCount: (count: number) => void;
}

export function CompareMeans({
    stats,
    size,
    select,
    seed,
    redraw,
    weights,
    count: requested,
    selectCount,
}: PopulationProps) {
    const [mean, sd] = weights
        ? stats.population_moments(0, 100, Float64Array.from(weights))
        : [normalPopulation.mean, normalPopulation.sd];
    const standardError = sd / Math.sqrt(size);
    let source: DrawSource = { kind: 'normal-z', sampleSize: size };
    if (weights) {
        source = {
            kind: 'sample-z',
            weights,
            lo: 0,
            hi: 100,
            center: mean,
            standardError,
            sampleSize: size,
        };
    }
    const draws = useDraws(source, requested, seed);
    const { values, error } = draws;
    const received = Math.min(draws.received, requested);
    const scores = useMemo(() => values.subarray(0, received), [values, received]);
    return (
        <div className={panel}>
            <SampleSize size={size} select={select} />
            <SampleCount count={requested} select={selectCount} />
            {error ? (
                <div role="alert">{error}</div>
            ) : received ? (
                <MeanResults
                    stats={stats}
                    scores={scores}
                    mean={mean}
                    standardError={standardError}
                    done={received === requested}
                />
            ) : (
                <div className="py-4 text-center" role="status">
                    Drawing samples…
                </div>
            )}
            <button className="btn btn-sm self-center" type="button" onClick={redraw}>
                Plot again
            </button>
        </div>
    );
}

function MeanResults({
    stats,
    scores,
    mean,
    standardError,
    done,
    factor = 1,
    unit = '',
    spacing,
}: {
    stats: Stats;
    scores: Float64Array;
    mean: number;
    standardError: number;
    done: boolean;
    factor?: number;
    unit?: string;
    spacing?: number;
}) {
    const received = scores.length;
    // Keep whole distance increments in each bin for rounded commute distances.
    const width = spacing ? spacing * Math.max(1, Math.round(1 / (6 * spacing))) : 1 / 6;
    const halfBins = Math.round(4 / width);
    const limit = halfBins * width;
    let sum = 0;
    for (const z of scores) sum += mean + z * standardError;
    const [below, between, above] = tailShares(scores);
    return (
        <>
            <SamplingComparison
                values={scores}
                domain={[-limit, limit]}
                bins={2 * halfBins}
                label="Standardized sample mean"
                reference="Standard normal"
                cdf={(xs) => stats.normal_cdf_grid(xs)}
                estimateDensity={done ? stats.kernel_density : undefined}
                cutoffs={1.96}
            />
            <Readings
                entries={[
                    ['Below −1.96', below],
                    ['Between cutoffs', between],
                    ['Above +1.96', above],
                ]}
            />
            <MeanSummary population={mean * factor} average={(sum / received) * factor} unit={unit} />
        </>
    );
}

function tailShares(scores: Float64Array) {
    let below = 0;
    let above = 0;
    for (const score of scores) {
        if (score < -1.96) below++;
        if (score > 1.96) above++;
    }
    return [below, scores.length - below - above, above].map((n) => (scores.length ? percent(n / scores.length) : '—'));
}

export function CompareStandardErrors({
    stats,
    weights,
    size,
    select,
    seed,
    count,
    selectCount,
    redraw,
}: PopulationProps & { weights: number[] }) {
    const [mean, sd] = stats.population_moments(0, 100, Float64Array.from(weights));
    const { values, received, error, done } = useDraws(
        { kind: 'sample-stats', lo: 0, hi: 100, weights, sampleSize: size },
        count,
        seed,
    );
    const result = useMemo(() => {
        if (!done || !received || error) return;
        const paired = compareStandardErrors(values.subarray(0, 2 * received), size, mean, sd);
        const xs = grid(-5, 5, 241);
        const density = (scores: Float64Array) =>
            scores.length > 1 && scores.some((x) => x !== scores[0])
                ? stats.kernel_density(scores, xs)
                : new Float64Array();
        const known = density(paired.known);
        const estimated = density(paired.estimated);
        const normal = stats.pdf_grid(DistKind.Normal, [0, 1], xs);
        const points = (ys: Float64Array) => Array.from(ys, (y, i): [number, number] => [xs[i], y]);
        const lines: PlotLine[] = [
            { points: points(known), tone: 'series-3' },
            { points: points(estimated), tone: 'series-1' },
            { points: points(normal), tone: 'series-2', dashed: true },
        ];
        const top = Math.ceil(Math.max(0.6, ...known, ...estimated) * 5) / 5;
        return {
            lines,
            top,
            average: paired.average,
            undefinedCount: received - paired.estimated.length,
            rows: [
                { label: 'True SE', shares: tailShares(paired.known), swatch: 'border-series-3' },
                { label: 'Estimated SE', shares: tailShares(paired.estimated), swatch: 'border-series-1' },
                {
                    label: 'Standard normal',
                    shares: ['2.50%', '95.00%', '2.50%'],
                    swatch: 'border-series-2 border-dashed',
                },
            ],
        };
    }, [done, error, values, received, size, mean, sd, stats]);
    return (
        <div className={panel}>
            <SampleSize size={size} select={select} options={sizes.village} />
            <SampleCount count={count} select={selectCount} />
            {error ? (
                <div role="alert">{error}</div>
            ) : !result || result.average === null ? (
                <div className="py-4 text-center" role="status">
                    Drawing samples…
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-evenly gap-x-3 gap-y-2">
                        {result.rows.map(({ label, swatch }, i) => (
                            <div key={label} className="flex flex-col items-center gap-1">
                                <span className="flex items-center gap-1.5 font-semibold">
                                    <span className={'w-5 border-t-[3px] ' + swatch} />
                                    {label}
                                </span>
                                {i < 2 && (
                                    <Tex display>
                                        {i === 0
                                            ? String.raw`z=\frac{\bar x-\mu}{\sigma/\sqrt{${size}}}`
                                            : String.raw`t=\frac{\bar x-\mu}{s/\sqrt{${size}}}`}
                                    </Tex>
                                )}
                            </div>
                        ))}
                    </div>
                    <LinePlot
                        description={`True SE and estimated SE for ${received.toLocaleString('en-US')} samples of size ${size} compared with the standard normal density`}
                        lines={result.lines}
                        xDomain={[-5, 5]}
                        xTicks={[-4, -2, 0, 2, 4]}
                        xLabel="Standardized sample mean"
                        yDomain={[0, result.top]}
                        yTicks={grid(0, result.top, 4)}
                        formatY={(y) => String(+y.toFixed(2))}
                        yLabel="Density"
                        verticals={[
                            { value: -1.96, label: '−1.96', tone: 'ink-2' },
                            { value: 1.96, label: '+1.96', tone: 'ink-2' },
                        ]}
                    />
                    <table
                        aria-label="Proportion of scores by standard error"
                        className="w-full table-fixed text-right text-xs sm:text-sm"
                    >
                        <thead className="text-ink-2">
                            <tr>
                                <th scope="col" className="w-[31%] text-left">
                                    Reference
                                </th>
                                <th scope="col">Below −1.96</th>
                                <th scope="col">Between cutoffs</th>
                                <th scope="col">Above +1.96</th>
                            </tr>
                        </thead>
                        <tbody>
                            {result.rows.map((item) => (
                                <tr key={item.label} className="border-t border-rule">
                                    <th scope="row" className="py-2 text-left">
                                        <span className="flex items-center gap-1.5">
                                            <span
                                                className={'hidden w-5 shrink-0 border-t-[3px] sm:block ' + item.swatch}
                                            />
                                            {item.label}
                                        </span>
                                    </th>
                                    {item.shares.map((share, i) => (
                                        <td key={i} className="font-mono">
                                            {share}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {result.undefinedCount > 0 && (
                        <div className="text-center text-xs text-ink-2">
                            Undefined t (SE = 0) · {result.undefinedCount}
                        </div>
                    )}
                    <MeanSummary population={mean} average={result.average} />
                </>
            )}
            <button type="button" className="btn btn-sm self-center" onClick={redraw}>
                Simulate again
            </button>
        </div>
    );
}

export function CommuteExample({
    stats,
    seed,
    size,
    count,
    homePercent,
    select,
    selectCount,
    selectHome,
    redraw,
}: ComparisonProps & {
    count: number;
    homePercent: number;
    selectCount: (count: number) => void;
    selectHome: (share: number) => void;
}) {
    const distance = measurement(useUnits(), 'km');
    const { weights, heights, mean, sd } = useMemo(() => commutePopulation(homePercent), [homePercent]);
    const { values, received, error, done } = useDraws(
        { kind: 'cat-statistic', weights, statistic: 'mean', sampleSize: size },
        count,
        seed,
    );
    const standardError = sd / Math.sqrt(size);
    const scores = useMemo(
        () => values.subarray(0, received).map((x) => (x - mean) / standardError),
        [values, received, mean, standardError],
    );
    const step = distance.value(KM);
    return (
        <div role="group" aria-label="Zero-inflated population" className="flex min-w-0 flex-col gap-3">
            <div className={row}>
                Working from home
                <Choices
                    label="Working from home"
                    options={homeShares.map((share) => ({ key: String(share), label: share + '%' }))}
                    selected={String(homePercent)}
                    onSelect={(key) => selectHome(Number(key))}
                />
            </div>
            <PopulationChart
                description={`Commute distance in ${distance.symbol}, ${homePercent}% working from home`}
                population={{
                    lo: -step / 2,
                    hi: (heights.length - 0.5) * step,
                    digits: 2,
                    format: (x, digits = 2) => String(+x.toFixed(digits)),
                }}
                discrete
                heights={heights}
                height={180}
            />
            <div className="text-center text-sm text-ink-2">Commute distance ({distance.symbol})</div>
            <div className={panel}>
                <SampleSize size={size} select={select} />
                <SampleCount count={count} select={selectCount} />
                {error ? (
                    <div role="alert">{error}</div>
                ) : received ? (
                    <MeanResults
                        stats={stats}
                        scores={scores}
                        mean={mean}
                        standardError={standardError}
                        factor={distance.factor}
                        unit={distance.symbol}
                        done={done}
                        spacing={KM / (size * standardError)}
                    />
                ) : (
                    <div role="status" className="py-4 text-center">
                        Drawing samples…
                    </div>
                )}
                <button type="button" className="btn btn-sm self-center" onClick={redraw}>
                    Plot again
                </button>
            </div>
        </div>
    );
}

interface LotteryProps {
    stats: Stats;
    seed: number;
    dailyWinChance: number;
    selectChance: (chance: number) => void;
    years: number;
    people: number;
    standardized: boolean;
    selectYears: (years: number) => void;
    selectPeople: (people: number) => void;
    setStandardized: (standardized: boolean) => void;
    redraw: () => void;
}

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const signedDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', signDisplay: 'exceptZero' });

export function LotteryExample({
    stats,
    seed,
    dailyWinChance,
    selectChance,
    years,
    people,
    standardized,
    selectYears,
    selectPeople,
    setStandardized,
    redraw,
}: LotteryProps) {
    const { days, perWin, frequencies, scores, expectedWins, sd, average } = useMemo(
        () => lotteryEarnings(years, people, seed, dailyWinChance),
        [years, people, seed, dailyWinChance],
    );
    const expected = prize * dailyWinChance;
    const values = standardized ? scores : scores.map((_, wins) => wins * perWin);
    const toAxis = (wins: number) => (standardized ? (wins - expectedWins) / sd : wins * perWin);
    // One bin per possible win count, including the full range of observed payouts.
    const firstWin = frequencies.findIndex((n) => n > 0);
    const low = Math.min(firstWin, Math.floor(expectedWins - 4 * sd));
    const high = Math.max(frequencies.length - 1, Math.ceil(expectedWins + 4 * sd));
    const bandwidth = 0.6 * (standardized ? 1 / sd : perWin);
    // Identical earnings share a kernel. This keeps the cost proportional to
    // the number of distinct payouts instead of the number of people.
    const density = (xs: Float64Array, points: number[]) =>
        Float64Array.from(
            points,
            (x) =>
                xs.reduce(
                    (sum, value, i) => sum + frequencies[i] * Math.exp(-0.5 * ((x - value) / bandwidth) ** 2),
                    0,
                ) /
                (people * bandwidth * Math.sqrt(2 * Math.PI)),
        );
    const below = frequencies.reduce((sum, n, i) => (scores[i] < -1.96 ? sum + n : sum), 0);
    const above = frequencies.reduce((sum, n, i) => (scores[i] > 1.96 ? sum + n : sum), 0);
    return (
        <div role="group" aria-label="Daily lottery" className={panel}>
            <div className={row}>
                Daily chance of winning
                <Choices
                    label="Daily chance of winning"
                    options={lotteryChances.map((p) => ({
                        key: String(p),
                        label: p.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 3 }),
                    }))}
                    selected={String(dailyWinChance)}
                    onSelect={(v) => selectChance(Number(v))}
                />
            </div>
            <div className={row}>
                Years entered
                <Choices
                    label="Years entered"
                    options={lotteryYears.map((n) => ({ key: String(n), label: String(n) }))}
                    selected={String(years)}
                    onSelect={(v) => selectYears(Number(v))}
                />
            </div>
            <div className={row}>
                People
                <Choices
                    label="People"
                    options={lotteryPeople.map((n) => ({ key: String(n), label: n.toLocaleString('en-US') }))}
                    selected={String(people)}
                    onSelect={(v) => selectPeople(Number(v))}
                />
            </div>
            <Readings
                entries={[
                    ['Days per person', days.toLocaleString('en-US')],
                    ['Expected wins per person', expectedWins.toFixed(2)],
                    ['Daily average for one win', dollars.format(perWin)],
                    ['Never won', percent(frequencies[0] / people)],
                ]}
            />
            <div className={row}>
                <Choices
                    label="Earnings scale"
                    options={[
                        { key: 'dollars', label: 'Dollars per day' },
                        { key: 'z', label: 'Standardized' },
                    ]}
                    selected={standardized ? 'z' : 'dollars'}
                    onSelect={(key) => setStandardized(key === 'z')}
                />
            </div>
            <SamplingComparison
                values={values}
                frequencies={frequencies}
                sampleUnit="people"
                domain={[toAxis(low - 0.5), toAxis(high + 0.5)]}
                bins={high - low + 1}
                label={standardized ? 'Standardized earnings' : 'Average daily earnings ($)'}
                reference={standardized ? 'Standard normal' : 'Normal approximation'}
                cdf={(xs) => stats.normal_cdf_grid(standardized ? xs : xs.map((x) => (x - expected) / (sd * perWin)))}
                estimateDensity={density}
                cutoffs={standardized ? 1.96 : undefined}
            />
            {standardized && (
                <Readings
                    entries={[
                        ['Below −1.96', percent(below / people)],
                        ['Between cutoffs', percent((people - below - above) / people)],
                        ['Above +1.96', percent(above / people)],
                    ]}
                />
            )}
            <Readings
                entries={[
                    ['Expected per day', dollars.format(expected)],
                    ['Mean per day', dollars.format(average)],
                    ['Mean error', signedDollars.format(average - expected)],
                ]}
            />
            <button className="btn btn-sm self-center" type="button" onClick={redraw}>
                Simulate again
            </button>
        </div>
    );
}

const mean = 50;
const populationSD = 100 / Math.sqrt(12);
const rawCenters = Float64Array.from({ length: 101 }, (_, i) => ((i + 0.5) * 100) / 101);
const scoreCenters = Float64Array.from({ length: 50 }, (_, i) => (i - 0.5) / 6 - 4);

function summarizeScale(scores: Float64Array, size: number) {
    const se = populationSD / Math.sqrt(size);
    const raw = Array<number>(101).fill(0);
    // The end entries keep scores outside ±4 in the denominator.
    const standardized = Array<number>(50).fill(0);
    for (const score of scores) {
        raw[Math.floor(((mean + score * se) * 101) / 100)]++;
        standardized[Math.max(0, Math.min(49, Math.floor((score + 4) * 6) + 1))]++;
    }
    return { size, raw, standardized };
}

export function SampleMeanScale({
    stats,
    size,
    select,
    seed,
    standardized,
}: Omit<ComparisonProps, 'redraw'> & { standardized: boolean }) {
    const { values, received, error, done } = useDraws(
        size >= 50
            ? { kind: 'uniform-mean-z', sampleSize: size }
            : {
                  kind: 'sample-z',
                  weights: [1, 1],
                  lo: 0,
                  hi: 100,
                  sampleSize: size,
                  center: mean,
                  standardError: populationSD / Math.sqrt(size),
              },
        standardizationCount,
        seed,
    );
    const [playing, setPlaying] = useState(false);
    const [frame, setFrame] = useState<ReturnType<typeof summarizeScale>>();
    const last = size === standardizationSizes.at(-1);

    // Swap both plots and the readouts together, keeping the last pair on screen while drawing.
    useEffect(() => {
        if (error) {
            setPlaying(false);
            return;
        }
        if (!done || received !== standardizationCount) return;
        setFrame(summarizeScale(values.subarray(0, received), size));
        if (last) setPlaying(false);
    }, [done, error, last, received, size, values]);

    const advance = useEffectEvent(() => select(standardizationSizes[standardizationSizes.indexOf(size) + 1]));
    useEffect(() => {
        if (!playing || !done || last || frame?.size !== size) return;
        const timer = window.setTimeout(advance, 1100);
        return () => window.clearTimeout(timer);
    }, [playing, done, last, size, frame]);

    const toggle = () => {
        if (!playing && last) select(standardizationSizes[0]);
        setPlaying(!playing);
    };
    const visible = frame?.size ?? size;
    const se = populationSD / Math.sqrt(visible);
    return (
        <div
            className={panel}
            role="group"
            aria-label={standardized ? 'Sample means and standardized means' : 'Variance of the sample mean'}
        >
            {!standardized && <div className="text-center text-ink-2">Uniform population from 0 to 100 · μ = 50</div>}
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>
                    Sample size <strong className="font-mono text-base">{visible.toLocaleString('en-US')}</strong>
                </span>
                {!standardized && (
                    <span>
                        <Tex>{String.raw`\operatorname{Var}(\bar X)`}</Tex>{' '}
                        <strong className="font-mono text-base">{Number((se * se).toPrecision(5))}</strong>
                    </span>
                )}
                <span>
                    SE <strong className="font-mono text-base">{se.toFixed(4)}</strong>
                </span>
            </div>
            <div className="[&_[role=radiogroup]]:grid [&_[role=radiogroup]]:grid-cols-5 sm:[&_[role=radiogroup]]:grid-cols-10 [&_button]:min-h-8 [&_button]:min-w-0 [&_button]:px-0">
                <Choices
                    label="Sample size"
                    selected={String(visible)}
                    options={standardizationSizes.map((n) => ({
                        key: String(n),
                        label: n >= 1_000_000 ? n / 1_000_000 + 'M' : n >= 1000 ? n / 1000 + 'K' : String(n),
                    }))}
                    onSelect={(key) => {
                        setPlaying(false);
                        select(Number(key));
                    }}
                />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-ink-2">
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-series-1" />
                    1,000,000 samples
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="w-5 border-t-[3px] border-series-2" />
                    Normal approximation
                </span>
            </div>
            {error ? (
                <div role="alert">{error}</div>
            ) : frame ? (
                <>
                    <SamplingComparison
                        compact
                        values={rawCenters}
                        frequencies={frame.raw}
                        domain={[0, 100]}
                        bins={101}
                        label="Sample mean"
                        reference={'Normal · mean 50, SD ' + se.toFixed(4)}
                        cdf={(xs) => stats.normal_cdf_grid(xs.map((x) => (x - mean) / se))}
                    />
                    {standardized && (
                        <SamplingComparison
                            compact
                            values={scoreCenters}
                            frequencies={frame.standardized}
                            domain={[-4, 4]}
                            bins={48}
                            label="Standardized sample mean"
                            reference="Standard normal"
                            cdf={(xs) => stats.normal_cdf_grid(xs)}
                        />
                    )}
                </>
            ) : (
                <div
                    role="status"
                    className={standardized ? 'grid h-96 place-items-center' : 'grid h-48 place-items-center'}
                >
                    Drawing samples…
                </div>
            )}
            <button
                type="button"
                className="btn btn-primary self-center min-w-28"
                onClick={toggle}
                disabled={!frame || !!error}
            >
                {playing ? 'Pause' : last ? 'Replay' : 'Play'}
            </button>
        </div>
    );
}
