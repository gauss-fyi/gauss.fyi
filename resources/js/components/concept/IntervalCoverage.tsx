import { useEffect, useMemo, useRef, useState } from 'react';
import { NumberPresets } from '@/components/controls/NumberControl';
import { IntervalStatistics } from '@/components/viz/IntervalStatistics';
import type { Stats } from '@/lib/stats';
import { IntervalStrip } from '@/components/viz/IntervalStrip';
import { RejectionRates } from '@/components/viz/RejectionRates';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useUnits } from '@/hooks/useUnits';
import {
    catEstimateAt,
    catInterval,
    CAT_WEIGHTS,
    catStatistics,
    intervalStatistics,
    normalIntervals,
    villageMoments,
} from '@/lib/catSampling';
import { measurement } from '@/lib/units';
import { randomSeed } from '@/lib/examples';
import { studentMeanInterval } from '@/lib/studentT';

interface Props {
    stats: Stats;
    population: 'village' | 'normal';
    seed: number;
    level: number;
    levels: number[];
    changeLevel: (level: number) => void;
    sampleSizes: { presets: number[]; value: number; onChange: (n: number) => void };
}

const columns = 'grid grid-cols-[4rem_minmax(0,1fr)_4.5rem] items-center gap-x-1';
const limit = 10_000;
const firstBatch = 50;
const number = (n: number) => n.toLocaleString('en-US');
const decision = (misses: boolean) => (misses ? 'Misses μ' : 'Contains μ');

export function IntervalCoverage(props: Props) {
    const [newSeed, setNewSeed] = useState<number>();
    const seed = newSeed ?? props.seed;
    return (
        <CoverageRun
            key={seed}
            {...props}
            seed={seed}
            autoStart={newSeed !== undefined}
            restart={() => setNewSeed(randomSeed())}
        />
    );
}

function CoverageRun({
    stats,
    population,
    seed,
    level,
    levels,
    changeLevel,
    sampleSizes,
    autoStart,
    restart,
}: Props & { autoStart: boolean; restart: () => void }) {
    const n = sampleSizes.value;
    const normal = population === 'normal';
    const first = useMemo(
        () => (normal ? normalIntervals(stats, seed, n, 0, 1) : catStatistics(CAT_WEIGHTS, seed, n, 'interval', 0, 1)),
        [normal, stats, seed, n],
    );
    const { critical, df } = useMemo(
        () => studentMeanInterval(stats, first[0], first[1], n, level),
        [stats, first, n, level],
    );
    const distance = measurement(useUnits(), 'km');
    const reduced = usePrefersReducedMotion();
    const panel = useRef<HTMLDivElement>(null);
    const [selected, setSelected] = useState<number>();
    const [playing, setPlaying] = useState(autoStart);
    const [shown, setShown] = useState(autoStart && !reduced ? firstBatch : 1);
    const { values, received, error } = useDraws(
        normal
            ? { kind: 'normal-interval', sampleSize: n }
            : { kind: 'cat-statistic', statistic: 'interval', weights: CAT_WEIGHTS, sampleSize: n },
        playing ? limit : shown,
        seed,
    );
    const count = Math.max(1, Math.min(shown, received));
    const done = count === limit;
    const { mean: mu, sd } = villageMoments;
    const samples = useMemo(() => (count === 1 ? first : values.subarray(0, 2 * count)), [count, values, first]);
    const data = useMemo(() => intervalStatistics(samples, mu, critical, level), [samples, mu, critical, level]);
    const { contained, extent } = data;
    const span = Math.max(extent * 1.05, (6 * sd) / Math.sqrt(n), 0.01);
    const current = selected ?? count;
    const sample = catEstimateAt(samples, current - 1);
    const { mean, half, misses } = catInterval(sample, mu, critical);

    const score = sample.se ? (mean - mu) / sample.se : NaN;
    const next = reduced ? limit : Math.min(limit, Math.ceil(shown * 1.15));
    const ready = received >= next;
    useEffect(() => {
        if (!playing || !ready || done) return;
        const timer = window.setTimeout(
            () => {
                setShown(next);
                if (next === limit) setPlaying(false);
            },
            reduced ? 0 : 80,
        );
        return () => window.clearTimeout(timer);
    }, [playing, ready, done, reduced, next]);

    const advance = (amount?: number) => {
        panel.current?.scrollTo(0, 0);
        setSelected(undefined);
        if (amount) {
            setPlaying(false);
            setShown(Math.min(limit, count + amount));
        } else {
            if (!playing && !reduced) setShown(Math.max(count, firstBatch));
            setPlaying(!playing);
        }
    };
    return (
        <section
            aria-label={normal ? 'Normal population coverage' : 'Village population coverage'}
            className="@container flex min-w-0 flex-col gap-3 py-2 text-sm text-ink sm:rounded-2xl sm:border sm:border-rule sm:p-4"
        >
            <div className="flex flex-wrap items-center justify-center gap-2 font-semibold">
                Sample size
                <NumberPresets label="Sample size for repeated samples" {...sampleSizes} />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 font-semibold">
                Confidence level (%)
                <NumberPresets
                    label="Confidence level for repeated samples"
                    presets={levels}
                    value={level}
                    onChange={(value) => {
                        setPlaying(false);
                        changeLevel(value);
                    }}
                />
            </div>
            <div className="grid items-start gap-4 border-y border-rule py-3 @xl:grid-cols-2">
                <div className="min-w-0">
                    <div className={columns + ' mb-1 text-xs font-semibold text-ink-2'}>
                        <span>Sample #</span>
                        <span className="text-center">μ = {distance.format(mu, 4)}</span>
                        <span className="text-right">{level}% CI</span>
                    </div>
                    <IntervalStrip
                        count={count}
                        center={mu}
                        span={span}
                        visible={6}
                        columns={columns}
                        selected={selected}
                        panelRef={panel}
                        label="Sample interval history"
                        onScroll={(top, firstNumber) => {
                            if (top > 0) setPlaying(false);
                            setSelected(top > 0 ? firstNumber : undefined);
                        }}
                        rowAt={(index) => {
                            const interval = catInterval(catEstimateAt(samples, index - 1), mu, critical);
                            const { mean, half, misses } = interval;
                            return {
                                ...interval,
                                decision: decision(misses),
                                description: `Sample ${number(index)}, ${level}% CI ${distance.number(mean - half, 4)} to ${distance.format(mean + half, 4)}, ${decision(misses)}`,
                                select: () => {
                                    setPlaying(false);
                                    setSelected(index);
                                },
                            };
                        }}
                    />
                </div>
                <IntervalStatistics stats={stats} df={df} critical={critical} data={data} current={score} />
            </div>
            <div
                className="flex flex-col items-center gap-1 rounded-xl bg-paper-2 py-2 text-center tabular-nums"
                aria-live={playing && !done ? 'off' : 'polite'}
            >
                <strong className="text-balance">
                    Sample {number(current)} · n = {number(n)}
                    <span className="hidden @sm:inline"> · </span>
                    <br className="@sm:hidden" />
                    t = {Number.isFinite(score) ? score.toFixed(3) : '—'} ·{' '}
                    <span className={misses ? 'whitespace-nowrap text-red' : 'whitespace-nowrap text-series-1'}>
                        {decision(misses)}
                    </span>
                </strong>
                <div className="flex flex-wrap justify-center gap-x-2 font-mono text-xs sm:text-sm">
                    <span>
                        {distance.number(mean, 4)} ± {+critical.toFixed(4)} × {distance.number(sample.se, 4)}
                    </span>
                    <span>
                        ≈ [{distance.number(mean - half, 4)}, {distance.number(mean + half, 4)}] {distance.symbol}
                    </span>
                </div>
            </div>
            <RejectionRates
                title={`Coverage · ${((100 * contained) / count).toFixed(2)}%`}
                subtitle={`${number(contained)} of ${number(count)} ${count === 1 ? 'contains' : 'contain'} μ`}
                names={['Miss rate']}
                outcome="for intervals"
                count={count}
                errors={[count - contained]}
                targetPercent={100 - level}
                compact
            />
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-ink-2 tabular-nums sm:text-sm">
                <span>
                    Entirely below μ <strong className="text-ink">{((100 * data.below) / count).toFixed(2)}%</strong>
                </span>
                <span>
                    Entirely above μ <strong className="text-ink">{((100 * data.above) / count).toFixed(2)}%</strong>
                </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
                <button type="button" className="btn btn-primary btn-sm" onClick={done ? restart : () => advance()}>
                    {done ? 'New Run' : playing ? 'Pause' : reduced ? 'Show ' + number(limit) : 'Run Simulation'}
                </button>
                {[1, 100, 1000].map((amount) => (
                    <button
                        type="button"
                        key={amount}
                        className="btn btn-sm"
                        disabled={done}
                        onClick={() => advance(amount)}
                    >
                        Add {number(amount)}
                    </button>
                ))}
            </div>
            {error && (
                <div role="alert" className="text-red">
                    {error}
                </div>
            )}
            <table className="w-full border-t border-rule text-right text-xs tabular-nums sm:text-sm">
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="pt-2 text-left">
                            Percentile
                        </th>
                        <th scope="col" className="pt-2">
                            {data.tail}th
                        </th>
                        <th scope="col" className="pt-2">
                            {100 - data.tail}th
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th className="text-left font-normal" scope="row">
                            Simulated t
                        </th>
                        <td>{data.bounds?.[0].toFixed(3) ?? '—'}</td>
                        <td>{data.bounds?.[1].toFixed(3) ?? '—'}</td>
                    </tr>
                    <tr>
                        <th className="text-left font-normal" scope="row">
                            Critical values
                        </th>
                        <td>−{critical.toFixed(3)}</td>
                        <td>{critical.toFixed(3)}</td>
                    </tr>
                </tbody>
            </table>
        </section>
    );
}
