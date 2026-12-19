import { Axes, Curve, Dot, Track, frame, grid, stepValue } from './chart';
import { useWidth } from './useWidth';

const limits = { min: -60, max: 60, step: 1 };
const examples = [
    { error: -50, label: '50% too low' },
    { error: 0, label: 'True SE' },
    { error: 50, label: '50% too high' },
];

export function signedPercent(value: number) {
    return (value > 0 ? '+' : value < 0 ? '−' : '') + Number(Math.abs(value).toFixed(1)) + '%';
}

interface Props {
    error: number;
    baseline: number;
    onChange: (error: number) => void;
}

export function StandardErrorPlot({ error, baseline, onChange }: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const narrow = width < 420;
    const height = narrow ? 244 : 278;
    const f = frame(width, height, [limits.min, limits.max], [0, 4], { left: 41, right: 15, bottom: 48, top: 14 });
    const score = (x: number) => baseline / (1 + x / 100);
    const points = grid(limits.min, limits.max, 81).map((x): [number, number] => [f.x(x), f.y(score(x))]);
    const value = score(error).toFixed(2);
    return (
        <>
            <div ref={ref} style={{ height }} className="relative select-none">
                <svg
                    width={width}
                    height={height}
                    role="img"
                    aria-label="The t-statistic as the estimated standard error changes"
                >
                    <Axes
                        frame={f}
                        xTicks={narrow ? [-50, 0, 50] : [-50, -25, 0, 25, 50]}
                        formatX={signedPercent}
                        xLabel="Error in the SE estimate"
                        yLabel="t-statistic"
                        yTicks={[0, 1, 2, 3, 4]}
                        rules={[1, 2, 3, 4]}
                    />
                    <Curve points={points} stroke="series-1" width={2.6} />
                    {examples.map(({ error: x }) => (
                        <g key={x}>
                            <line
                                x1={f.x(x)}
                                x2={f.x(x)}
                                y1={f.y(score(x))}
                                y2={f.bottom}
                                strokeDasharray="2 4"
                                className="stroke-ink-3"
                            />
                            <text
                                x={f.x(x) + (x === -50 ? 12 : 0)}
                                y={f.y(score(x)) - 16}
                                textAnchor={x === -50 ? 'start' : 'middle'}
                                className="fill-ink font-mono text-xs font-bold"
                            >
                                {score(x).toFixed(2)}
                            </text>
                            <Dot x={f.x(x)} y={f.y(score(x))} color="series-1" size={9} />
                        </g>
                    ))}
                    <path
                        d={`M${f.left},${f.y(score(error))}H${f.x(error)}V${f.bottom}`}
                        fill="none"
                        strokeDasharray="4 4"
                        strokeWidth={1.6}
                        className="stroke-series-2"
                    />
                    <Dot x={f.x(error)} y={f.y(score(error))} size={17} />
                </svg>
                <Track
                    label="Error in the SE estimate"
                    hint="Drag across the graph or use the arrow keys to change the estimated standard error."
                    style={{ left: f.left, width: f.right - f.left, top: 0, height: f.bottom + 6 }}
                    min={limits.min}
                    max={limits.max}
                    value={error}
                    valueText={signedPercent(error) + ', t = ' + value}
                    onDrag={(fraction) => onChange(Math.round(limits.min + fraction * (limits.max - limits.min)))}
                    onKey={(key) => onChange(stepValue(error, key, limits))}
                />
            </div>
            <div role="group" aria-label="Standard error examples" className="flex flex-wrap justify-center gap-1.5">
                {examples.map(({ error: x, label }) => (
                    <button
                        type="button"
                        className="rounded-full border-2 border-rule px-2.5 py-1 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card max-[390px]:px-1.5 max-[390px]:text-xs"
                        key={x}
                        aria-pressed={error === x}
                        onClick={() => onChange(x)}
                    >
                        {label}
                    </button>
                ))}
            </div>
        </>
    );
}
