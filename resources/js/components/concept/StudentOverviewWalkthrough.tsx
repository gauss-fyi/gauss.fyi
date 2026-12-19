import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { NumberControl } from '@/components/controls/NumberControl';
import { NormalPlot } from '@/components/viz/NormalPlot';
import { useStats } from '@/hooks/useStats';
import { centralNormalCutoff, formatArea, intervalPercent } from '@/lib/normalArea';
import { DF, type StudentProps } from '@/lib/studentT';
import { DistKind, type Stats } from '@/lib/stats';
import { LessonText } from './LessonText';
import { AreaPresets } from './NormalDistributionWalkthrough';
import { Walkthrough } from './Walkthrough';

const fmt = (value: number) => String(+value.toFixed(4)).replace('-', '−');

function CurveKey() {
    return (
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-xs">
            <span className="flex items-center gap-2 text-series-1">
                <span className="w-7 border-t-[3px]" />
                Student’s t
            </span>
            <span className="flex items-center gap-2">
                <span className="w-7 border-t-2 border-dashed" />
                Standard normal
            </span>
        </div>
    );
}

function CurveComparison({
    stats,
    df,
    lower,
    upper,
    step,
    select,
}: {
    stats: Stats;
    df: number;
    lower: number;
    upper: number;
    step: number;
    select: (lower: number, upper: number) => void;
}) {
    const edge = Math.max(5, Math.ceil(Math.max(-lower, upper)));
    const domain = { min: -edge, max: edge, step };
    const [lo, hi] = stats.t_cdf_grid(df, lower > 0 ? [-upper, -lower] : [lower, upper]);
    const t = formatArea(100 * (hi - lo), lower === upper);
    const normal = formatArea(intervalPercent(stats, 0, 1, lower, upper), lower === upper);
    return (
        <>
            <CurveKey />
            <div className="w-full">
                <NormalPlot
                    stats={stats}
                    studentDf={df}
                    mean={0}
                    sd={1}
                    reference={{ mean: 0, sd: 1 }}
                    range={domain}
                    interval={[lower, upper]}
                    onInterval={select}
                    drawInterval
                    xLabel="Score"
                />
            </div>
            <output className="flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-1 rounded-2xl bg-paper-2 px-3 py-3 font-mono text-sm">
                <span>
                    {fmt(lower)} ≤ score ≤ {fmt(upper)}
                </span>
                <strong className="text-series-1">t {t}</strong>
                <span>Normal {normal}</span>
            </output>
        </>
    );
}

const initialBounds = { lower: -1.96, upper: 1.96 };

// First whole number of degrees of freedom where the area within ±1.96 rounds to 95.00%.
const convergenceDf = { ...DF, max: 5116 };

function Convergence() {
    const stats = useStats();
    const reduced = usePrefersReducedMotion();
    const [df, setDf] = useState(convergenceDf.min);
    const [playing, setPlaying] = useState(false);
    const [bounds, setBounds] = useState(initialBounds);
    useEffect(() => {
        if (!playing) return;
        // Hold each of the first ten values long enough to read both percentages.
        const delay = df <= 10 ? 2000 : Math.max(110, 2000 * 0.75 ** (df - 10));
        const next = Math.min(convergenceDf.max, df + (df < 20 ? 1 : Math.ceil(df / 8)));
        const timer = window.setTimeout(() => {
            setDf(next);
            if (next === convergenceDf.max) setPlaying(false);
        }, delay);
        return () => window.clearTimeout(timer);
    }, [playing, df]);
    const seek = (value: number) => {
        setPlaying(false);
        setDf(value);
    };
    if (!stats) return <div role="status">Loading curves…</div>;
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <CurveComparison
                stats={stats}
                df={df}
                {...bounds}
                step={0.01}
                select={(lower, upper) => setBounds({ lower, upper })}
            />
            <div className="flex flex-wrap items-center justify-center gap-3">
                <NumberControl label="Degrees of freedom" {...convergenceDf} log value={df} onChange={seek} />
                <button
                    type="button"
                    className="btn btn-primary"
                    disabled={reduced && df === convergenceDf.max}
                    onClick={() => {
                        if (reduced) return seek(convergenceDf.max);
                        if (df === convergenceDf.max) setDf(convergenceDf.min);
                        setPlaying(!playing);
                    }}
                >
                    {playing ? 'Pause' : df === convergenceDf.max && !reduced ? 'Replay' : 'Play'}
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                        seek(convergenceDf.min);
                        setBounds(initialBounds);
                    }}
                    disabled={
                        df === convergenceDf.min &&
                        !playing &&
                        bounds.lower === initialBounds.lower &&
                        bounds.upper === initialBounds.upper
                    }
                >
                    Reset
                </button>
            </div>
        </div>
    );
}

function Comparison({ state, update }: StudentProps) {
    const stats = useStats();
    if (!stats) return <div role="status">Loading curves…</div>;
    const { df, middle } = state;
    const level = middle || 95;
    const critical = stats.quantile_grid(DistKind.StudentT, [df], [(1 + level / 100) / 2])[0];
    const lower = middle ? -critical : state.lower;
    const upper = middle ? critical : state.upper;
    const select = (lower: number, upper: number) => update({ middle: 0, lower, upper });
    return (
        <div className="flex min-w-0 flex-col items-center gap-3">
            <NumberControl
                label="Degrees of freedom"
                {...DF}
                log
                value={df}
                presets={[1, 2, 4, 9, 19, 49, 199]}
                onChange={(df) => update({ df })}
            />
            <CurveComparison stats={stats} df={df} lower={lower} upper={upper} step={0.05} select={select} />
            <LessonText name="drag-range" className="text-center text-sm text-ink-2">
                Drag across the graph to shade a range or move either orange dot.
            </LessonText>
            <AreaPresets
                lower={lower}
                upper={upper}
                middle={middle}
                select={select}
                onMiddle={(middle) => update({ middle })}
                between={
                    <LessonText name="between" as="span" className="text-sm font-semibold">
                        Probability between
                    </LessonText>
                }
            />
            <LessonText name="critical-values" className="text-ink-2">
                The endpoints of the middle <>{level}%</> are the <strong>critical values</strong> for a two-sided{' '}
                <>{level}%</> confidence interval. With <>{df}</> <>{df === 1 ? 'degree' : 'degrees'}</> of freedom,
                they’re approximately ±<>{critical.toFixed(3)}</> for t and ±
                <>{centralNormalCutoff(stats, level).toFixed(3)}</> for the standard normal distribution.
            </LessonText>
        </div>
    );
}

export function StudentOverviewWalkthrough(props: StudentProps) {
    return (
        <Walkthrough
            steps={[
                {
                    label: 'Heavier tails',
                    title: 'How does the t-distribution differ from the normal distribution?',
                    figure: null,
                    slots: { comparison: <Comparison {...props} />, convergence: <Convergence /> },
                },
            ]}
            current={0}
            onChange={() => {}}
        />
    );
}
