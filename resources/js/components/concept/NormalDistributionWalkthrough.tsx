import type { ReactNode } from 'react';
import { NumberControl } from '@/components/controls/NumberControl';
import { NormalPlot } from '@/components/viz/NormalPlot';
import { useStats } from '@/hooks/useStats';
import { areaRange, distances, initialArea, percentages, selectedArea, type AreaState } from '@/lib/normalArea';
import { MEAN, SD } from '@/lib/normalCurve';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

interface Props {
    state: AreaState;
    update: (change: Partial<AreaState>) => void;
}

const row = 'flex flex-wrap items-center justify-center gap-2';
const button =
    'min-h-9 rounded-full border-2 border-rule px-3 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card';
const fmt = (v: number) => String(+v.toFixed(4)).replace('-', '−');

function Curve({ state, update }: Props) {
    const stats = useStats();
    const { mean, sd, middle } = state;
    const standard = mean === 0 && sd === 1;
    const select = (lower: number, upper: number) => update({ middle: 0, lower, upper });
    const range = areaRange(state);
    const area = stats && selectedArea(stats, state);
    const { lower, upper } = area ?? state;
    const domain = {
        ...range,
        min: Math.min(range.min, Math.floor(lower)),
        max: Math.max(range.max, Math.ceil(upper)),
    };
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className={row}>
                <NumberControl label="Mean (μ)" {...MEAN} value={mean} onChange={(mean) => update({ mean })} />
                <NumberControl label="Standard deviation (σ)" {...SD} value={sd} onChange={(sd) => update({ sd })} />
                <button type="button" className="btn btn-sm" onClick={() => update(initialArea)}>
                    Reset
                </button>
            </div>
            <LessonText name="bell-standard" className="text-center text-sm text-ink-2">
                When the mean is 0 and the standard deviation is 1, we have the{' '}
                <strong>standard normal distribution</strong>. The values on the horizontal axis are then{' '}
                <strong>z-scores</strong>.
            </LessonText>
            {stats ? (
                <NormalPlot
                    stats={stats}
                    mean={mean}
                    sd={sd}
                    range={domain}
                    interval={[lower, upper]}
                    onInterval={select}
                    drawInterval
                    xLabel={standard ? 'z-score' : 'x'}
                />
            ) : (
                <div role="status" className="h-72">
                    Loading curve…
                </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-paper-2 px-3 py-3 text-ink">
                <span className="font-mono text-base">
                    P({fmt(lower)} ≤ {standard ? 'Z' : 'X'} ≤ {fmt(upper)})
                </span>
                <output className="font-mono text-lg font-bold text-series-1">
                    {area
                        ? (area.result.startsWith('<') || area.result.startsWith('>') ? '' : '≈ ') + area.result
                        : '…'}
                </output>
            </div>
            <LessonText name="bell-drag" className="text-center text-sm text-ink-2">
                Drag across the graph to shade a range, or move either orange dot.
            </LessonText>
            <AreaControls
                domain={domain}
                lower={lower}
                upper={upper}
                middle={middle}
                select={select}
                onMiddle={(middle) => update({ middle })}
                between={
                    <LessonText as="span" name="bell-probability-between" className="text-sm font-semibold">
                        Probability between
                    </LessonText>
                }
            />
        </div>
    );
}

export function AreaControls({
    domain,
    lower,
    upper,
    middle,
    select,
    onMiddle,
    between,
}: {
    domain: ReturnType<typeof areaRange>;
    lower: number;
    upper: number;
    middle: number;
    select: (lower: number, upper: number) => void;
    onMiddle: (middle: number) => void;
    between: ReactNode;
}) {
    return (
        <>
            <div className={row}>
                <NumberControl
                    label="From"
                    {...domain}
                    max={upper}
                    value={lower}
                    onChange={(v) => select(v, upper)}
                    format={fmt}
                />
                <NumberControl
                    label="To"
                    {...domain}
                    min={lower}
                    value={upper}
                    onChange={(v) => select(lower, v)}
                    format={fmt}
                />
            </div>
            <div className={row}>
                <span className="text-sm font-semibold">Middle</span>
                {percentages.map((p) => (
                    <button
                        key={p}
                        type="button"
                        className={button}
                        aria-label={'Middle ' + p + '%'}
                        aria-pressed={middle === p}
                        onClick={() => onMiddle(p)}
                    >
                        {p}%
                    </button>
                ))}
            </div>
            <div className={row}>
                {between}
                {distances.map((d) => (
                    <button
                        key={d}
                        type="button"
                        className={button}
                        aria-pressed={!middle && lower === -d && upper === d}
                        onClick={() => select(-d, d)}
                    >
                        −{d} and {d}
                    </button>
                ))}
            </div>
        </>
    );
}

export function NormalDistributionWalkthrough(props: Props) {
    return (
        <Walkthrough
            steps={[
                {
                    label: 'The bell curve',
                    title: 'The bell curve',
                    figure: null,
                    slots: { curve: <Curve {...props} /> },
                },
            ]}
            current={0}
            onChange={() => {}}
        />
    );
}
