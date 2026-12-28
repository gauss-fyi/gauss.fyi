import { useEffect, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { Axes, frame, grid } from '@/components/viz/chart';
import { useWidth } from '@/components/viz/useWidth';
import { useUnits } from '@/hooks/useUnits';
import { randomSeed } from '@/lib/examples';
import { advance, type Experiment, limit, type Run, start, targets } from '@/lib/largeNumbers';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

const labels = { coin: 'Flips', die: 'Rolls', height: 'People', income: 'People' };
const initialSeeds = { coin: 25, die: 78, height: 12, income: 63 };
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const percent = (fraction: number) => (fraction * 100).toFixed(2) + '%';

function Trace({ kind, run }: { kind: Exclude<Experiment, 'die'>; run: Run }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const height = measurement(useUnits(), 'cm');
    const target = targets[kind];
    const current = run.count ? run.sum / run.count : target;
    const values = run.points.map(([, value]) => value);
    const span = Math.max(
        kind === 'height' ? 10 : target,
        ...values.map((v) => Math.abs(v - target)),
        Math.abs(current - target),
    );
    const extent = Math.log10(Math.max(10, run.count));
    const low = Math.max(0, target - span);
    const high = target + span;
    const f = frame(width, 216, [0, extent], [low, high], { left: kind === 'income' ? 62 : 52, right: 19 });
    const ticks = grid(low, high, 5);
    const points = run.points.map(([n, value]) => [f.x(Math.log10(n)), f.y(value)]);
    const x = f.x(Math.log10(Math.max(1, run.count)));
    const y = f.y(current);
    if (run.count && run.points.at(-1)?.[0] !== run.count) points.push([x, y]);
    const tick = (value: number) => {
        if (kind === 'coin') return Math.round(value * 100) + '%';
        if (kind === 'income') return '$' + Math.round(value / 1000) + 'k';
        return height.value(value).toFixed(1);
    };
    return (
        <div ref={ref}>
            <svg
                width={width}
                height={216}
                role="img"
                aria-label={kind === 'coin' ? 'Running proportion of heads' : 'Running mean ' + kind}
            >
                <Axes
                    frame={f}
                    xTicks={[0, 1, 2, 3, 4, 5, 6].filter((t) => t <= extent)}
                    formatX={(t) => ['1', '10', '100', '1k', '10k', '100k', '1M'][t]}
                    xLabel={labels[kind] + ' (log scale)'}
                    yLabel=""
                    yTicks={ticks}
                    rules={ticks}
                    formatY={tick}
                />
                <line
                    x1={f.left}
                    x2={f.right}
                    y1={f.y(target)}
                    y2={f.y(target)}
                    className="stroke-series-2"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                />
                {run.count > 0 && (
                    <>
                        <polyline
                            points={points.join(' ')}
                            className="fill-none stroke-series-1"
                            strokeWidth={2.3}
                            strokeLinejoin="round"
                        />
                        <circle cx={x} cy={y} r={4.5} className="fill-series-1 stroke-card" strokeWidth={1.5} />
                    </>
                )}
            </svg>
        </div>
    );
}

function Faces({ run }: { run: Run }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [selected, select] = useState<number | null>(null);
    const face = selected ?? run.recent.at(-1) ?? 1;
    const rates = run.faces.map((count) => count / Math.max(1, run.count));
    const max = Math.max(0.1, Math.ceil(Math.max(...rates) * 10) / 10);
    const f = frame(width, 216, [0.5, 20.5], [0, max], { left: 41, right: 6 });
    const ticks = grid(0, max, 5);
    const bar = (f.right - f.left) / 20;
    return (
        <div ref={ref}>
            <svg width={width} height={216} aria-label="Proportion of rolls for each face">
                <Axes
                    frame={f}
                    xTicks={[]}
                    xLabel="Die face"
                    yLabel=""
                    yTicks={ticks}
                    rules={ticks}
                    formatY={(v) => +(100 * v).toFixed(1) + '%'}
                />
                {rates.map((rate, i) => {
                    const n = i + 1;
                    return (
                        <g
                            key={n}
                            role="button"
                            tabIndex={0}
                            aria-pressed={selected === n}
                            aria-label={'Face ' + n + ', ' + run.faces[i] + ' rolls, ' + percent(rate)}
                            className="cursor-pointer"
                            onClick={() => select(selected === n ? null : n)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    select(selected === n ? null : n);
                                }
                            }}
                        >
                            <rect
                                x={f.x(n) - bar / 2}
                                y={f.top}
                                width={bar}
                                height={f.bottom - f.top + 23}
                                fill="transparent"
                            />
                            <rect
                                x={f.x(n) - bar * 0.39}
                                width={bar * 0.78}
                                y={f.y(rate)}
                                height={f.bottom - f.y(rate)}
                                className={face === n ? 'fill-series-1' : 'fill-series-1/45'}
                            />
                            <text
                                x={f.x(n)}
                                y={f.bottom + 18}
                                textAnchor="middle"
                                fontSize={Math.min(11, bar * 0.75)}
                                className={face === n ? 'fill-ink font-bold' : 'fill-ink-2'}
                            >
                                {n}
                            </text>
                        </g>
                    );
                })}
                <line
                    x1={f.left}
                    x2={f.right}
                    y1={f.y(targets.die)}
                    y2={f.y(targets.die)}
                    className="pointer-events-none stroke-series-2"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                />
            </svg>
            <div className="text-center text-sm text-ink-2">
                Face {face} · {run.faces[face - 1].toLocaleString('en-US')} of {run.count.toLocaleString('en-US')} rolls
                · <strong className="font-mono text-series-1">{run.count ? percent(rates[face - 1]) : '—'}</strong>
            </div>
        </div>
    );
}

function ExperimentPanel({ kind, active = true }: { kind: Experiment; active?: boolean }) {
    const height = measurement(useUnits(), 'cm');
    const [run, setRun] = useState(() => advance(kind, start(initialSeeds[kind]), 10));
    const [playing, setPlaying] = useState(false);
    const done = run.count === limit;
    useEffect(() => {
        if (!playing || done || !active) return;
        const timer = window.setInterval(() => {
            setRun((previous) =>
                advance(kind, previous, Math.min(limit, previous.count + Math.ceil(previous.count * 0.08) + 1)),
            );
        }, 50);
        return () => window.clearInterval(timer);
    }, [playing, kind, done, active]);
    useEffect(() => {
        if (done || !active) setPlaying(false);
    }, [done, active]);
    const fmt = (v: number) =>
        kind === 'income' ? dollars.format(v) : kind === 'height' ? height.format(v, 2) : percent(v);
    const recent = run.recent.slice(kind === 'income' || kind === 'height' ? -3 : -6);
    return (
        <section
            className="flex min-w-0 flex-col gap-2 rounded-2xl border border-rule px-2 py-4 sm:px-4"
            aria-live="off"
            aria-label={{ coin: 'Coin flips', die: 'Die rolls', height: 'Heights', income: 'Annual incomes' }[kind]}
        >
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-2">
                <span>
                    {labels[kind]} <strong className="font-mono text-ink">{run.count.toLocaleString('en-US')}</strong>
                </span>
                {kind !== 'die' && (
                    <span>
                        {kind === 'coin' ? 'Heads' : 'Sample mean'}{' '}
                        <strong className="font-mono text-series-1">
                            {run.count ? fmt(run.sum / run.count) : '—'}
                        </strong>
                    </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-5 border-t-2 border-dashed border-series-2" />
                    {kind === 'coin' || kind === 'die' ? 'Probability' : 'Population mean'}{' '}
                    <strong className="font-mono text-ink">
                        {kind === 'die' ? '5%' : kind === 'coin' ? '50%' : fmt(targets[kind])}
                    </strong>
                </span>
            </div>
            {kind === 'die' ? <Faces run={run} /> : <Trace run={run} kind={kind} />}
            <div
                className="flex min-h-9 flex-wrap items-center justify-center gap-1 text-xs text-ink-2"
                aria-label="Most recent observations"
            >
                {recent.length > 0 && <span className="mr-1">Latest</span>}
                {recent.map((v, i) => (
                    <span
                        key={run.count - recent.length + i}
                        className={
                            'inline-flex h-7 min-w-7 items-center justify-center px-1 font-mono ' +
                            (kind === 'coin' ? 'rounded-full ' : 'rounded-md ') +
                            (i === recent.length - 1 ? 'bg-series-1/15 font-bold text-series-1' : 'bg-paper-2')
                        }
                    >
                        {kind === 'coin'
                            ? v
                                ? 'H'
                                : 'T'
                            : kind === 'die'
                              ? v
                              : kind === 'height'
                                ? height.format(v, 1)
                                : fmt(v)}
                    </span>
                ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                        if (done) setRun(start(randomSeed()));
                        setPlaying(!playing);
                    }}
                >
                    {playing ? 'Pause' : done ? 'New run' : 'Play'}
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    disabled={playing || done}
                    onClick={() => setRun(advance(kind, run, run.count + 1))}
                >
                    Add 1
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                        setPlaying(false);
                        setRun(start(randomSeed()));
                    }}
                >
                    Reset
                </button>
            </div>
        </section>
    );
}

const scenarios = [
    { key: 'coin', label: 'Coin flips' },
    { key: 'die', label: '20-sided die' },
    { key: 'height', label: 'Heights' },
    { key: 'income', label: 'Incomes' },
] satisfies { key: Experiment; label: string }[];

function Illustration() {
    const [selected, setSelected] = useState('coin');
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className="flex justify-center [&>[role=radiogroup]]:justify-center">
                <Choices label="Scenario" options={scenarios} selected={selected} onSelect={setSelected} />
            </div>
            {selected === 'coin' && (
                <LessonText name="lln-coin">
                    If we count heads as 1 and tails as 0, the sample mean is the proportion of flips that come up
                    heads.
                </LessonText>
            )}
            {selected === 'die' && (
                <LessonText name="lln-die">
                    Each face of a fair 20-sided die has a 5% chance of coming up on each roll. Select a bar to follow
                    one face.
                </LessonText>
            )}
            {selected === 'height' && (
                <LessonText name="lln-height">
                    We draw heights from a simulated population with a normal distribution.
                </LessonText>
            )}
            {selected === 'income' && (
                <LessonText name="lln-income">
                    Annual incomes in this simulated population are skewed to the right. Most people earn less than the
                    mean. A few earn much more.
                </LessonText>
            )}
            {scenarios.map(({ key }) => (
                <div key={key} hidden={selected !== key}>
                    <ExperimentPanel kind={key} active={selected === key} />
                </div>
            ))}
        </div>
    );
}

export function LawOfLargeNumbersWalkthrough() {
    return (
        <Walkthrough
            current={0}
            onChange={() => {}}
            steps={[
                {
                    label: 'Overview',
                    title: 'Sample proportions and means',
                    figure: null,
                    slots: {
                        illustration: <Illustration />,
                        // Earlier CMS revisions have four individual slots.
                        coin: <ExperimentPanel kind="coin" />,
                        die: <ExperimentPanel kind="die" />,
                        height: <ExperimentPanel kind="height" />,
                        income: <ExperimentPanel kind="income" />,
                    },
                },
            ]}
        />
    );
}
