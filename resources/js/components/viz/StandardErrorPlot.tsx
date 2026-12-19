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
    const height = narrow ? 288 : 316;
    const f = frame(width, height, [limits.min, limits.max], [0, 4], { left: 41, right: 15, bottom: 48, top: 50 });
    const score = (x: number) => baseline / (1 + x / 100);
    const points = grid(limits.min, limits.max, 81).map((x): [number, number] => [f.x(x), f.y(score(x))]);
    const value = score(error).toFixed(2);
    const magnitude = Math.abs(error);
    const offsets = error === 0 ? [0] : [-magnitude, magnitude];
    const annotations = offsets.map((offset) => {
        const x = f.x(offset);
        const y = f.y(score(offset));
        const halfLabel = narrow ? 48 : 63;
        const left = offset < 0 ? f.left : f.x(0);
        const right = offset < 0 ? f.x(0) : f.right;
        const labelX = offset === 0 ? x : Math.max(left + halfLabel, Math.min(x, right - halfLabel));
        const labelY = narrow ? 32 : Math.max(32, Math.min(y - 54, f.y(baseline) - 63));
        const change = signedPercent((-100 * offset) / (100 + offset));
        return { offset, x, y, labelX, labelY, change, statistic: score(offset).toFixed(2) };
    });
    return (
        <>
            <div ref={ref} style={{ height }} className="relative select-none">
                <svg
                    width={width}
                    height={height}
                    role="img"
                    aria-label={
                        'Test statistic by SE error. ' +
                        annotations
                            .map(
                                ({ offset, statistic, change }) =>
                                    signedPercent(offset) + ' SE gives ' + statistic + ' (' + change + ')',
                            )
                            .join('. ')
                    }
                >
                    <Axes
                        frame={f}
                        xTicks={narrow ? [-50, 0, 50] : [-50, -25, 0, 25, 50]}
                        formatX={signedPercent}
                        xLabel="Error in the SE estimate"
                        yLabel="Test statistic"
                        yTicks={[0, 1, 2, 3, 4]}
                        rules={[1, 2, 3, 4]}
                    />
                    <Curve points={points} stroke="series-1" width={2.6} />
                    <line
                        x1={f.left}
                        x2={f.right}
                        y1={f.y(baseline)}
                        y2={f.y(baseline)}
                        className="stroke-ink-3"
                        strokeDasharray="3 4"
                    />
                    {annotations.map(({ offset, x, y, labelX, labelY, change, statistic }) => (
                        <g key={Math.sign(offset)}>
                            <line
                                x1={x}
                                x2={x}
                                y1={y}
                                y2={f.bottom}
                                strokeDasharray="3 4"
                                className={offset === error ? 'stroke-series-2' : 'stroke-ink-3'}
                            />
                            <path
                                d={`M${labelX},${labelY + 7} L${x},${Math.min(labelY + 28, y - 10)} V${y}`}
                                fill="none"
                                className={offset === error ? 'stroke-series-2' : 'stroke-ink-3'}
                                strokeWidth={1.4}
                            />
                            <text
                                x={labelX}
                                y={labelY - 17}
                                textAnchor="middle"
                                className="fill-ink-2 font-mono text-[11px]"
                            >
                                SE {signedPercent(offset)}
                            </text>
                            <text
                                x={labelX}
                                y={labelY}
                                textAnchor="middle"
                                className="fill-ink font-mono font-bold"
                                fontSize={narrow ? 10.5 : 13}
                            >
                                {statistic} ({change})
                            </text>
                            {offset !== error && <Dot x={x} y={y} color="series-1" size={11} />}
                        </g>
                    ))}
                    {error !== 0 && (
                        <>
                            <Dot x={f.x(0)} y={f.y(baseline)} size={8} color="ink" />
                            <text
                                x={f.x(0)}
                                y={f.y(baseline) + 26}
                                textAnchor="middle"
                                stroke="var(--color-card)"
                                strokeWidth={4}
                                paintOrder="stroke"
                                className="fill-ink font-mono text-xs font-bold"
                            >
                                {baseline.toFixed(2)}
                            </text>
                        </>
                    )}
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
