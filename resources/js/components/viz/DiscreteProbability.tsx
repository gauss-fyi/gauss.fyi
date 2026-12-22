import type { ReactNode } from 'react';
import { percent } from '@/lib/probability';
import type { Mass } from '@/lib/discreteDistribution';
import { Axes, Dot, frame, grid, stepValue, Track } from './chart';
import { useWidth } from './useWidth';

interface Props {
    masses: Mass[];
    selected: Mass;
    xLabel: string;
    onChange: (k: number) => void;
}

function ProbabilityPlot({ masses, selected, xLabel, onChange, cumulative }: Props & { cumulative: boolean }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const min = masses[0].k;
    const max = masses[masses.length - 1].k;
    const top = cumulative ? 1 : Math.ceil(25 * Math.max(...masses.map((m) => m.probability))) / 25;
    const height = 218;
    const f = frame(width, height, [min - 0.75, max + 0.75], [0, top], { left: 60, top: 26, right: 20 });
    const step = f.x(min + 1) - f.x(min);
    const stride = Math.ceil(29 / step);
    const xTicks = masses.filter((_, index) => index % stride === 0).map((m) => m.k);
    const yTicks = grid(0, top, 5);
    const { k, probability } = selected;
    const value = cumulative ? selected.cumulative : probability;
    const x = f.x(k);
    const y = f.y(value);
    const name = cumulative ? 'Cumulative distribution function' : 'Probability mass function';
    const description = `P(X ${cumulative ? '≤' : '='} ${k}) is ${percent(value)}`;

    return (
        <div className="relative w-full min-w-0 select-none" style={{ height }} ref={ref}>
            <svg
                className="absolute inset-0 max-w-full"
                width={width}
                height={height}
                role="img"
                aria-label={name + '. ' + description}
            >
                <Axes
                    frame={f}
                    xLabel={xLabel}
                    yLabel={cumulative ? 'CDF' : 'PMF'}
                    xTicks={xTicks}
                    yTicks={yTicks}
                    formatY={(tick) => Math.round(100 * tick) + '%'}
                    rules={yTicks.slice(1)}
                />
                <path
                    d={`M${x} ${f.bottom} V${f.top} M${f.left} ${y} H${x}`}
                    fill="none"
                    strokeDasharray="4 4"
                    className="stroke-ink/65"
                />
                {cumulative ? (
                    <>
                        {masses.map((m, index) => {
                            const at = f.x(m.k);
                            const level = f.y(m.cumulative);
                            const previous = f.y(masses[index - 1]?.cumulative ?? 0);
                            const end = Math.min(f.right, at + step);
                            return (
                                <g key={m.k}>
                                    <line
                                        x1={at}
                                        x2={end}
                                        y1={level}
                                        y2={level}
                                        className="stroke-series-1"
                                        strokeWidth={2.5}
                                    />
                                    <line
                                        x1={at}
                                        x2={at}
                                        y1={previous}
                                        y2={level}
                                        className={m.k === k ? 'stroke-series-2' : 'stroke-series-1/50'}
                                        strokeWidth={m.k === k ? 3 : 1.5}
                                        strokeDasharray={m.k === k ? undefined : '2 2'}
                                    />
                                </g>
                            );
                        })}
                        <circle
                            cx={x}
                            cy={f.y(masses[k - min - 1]?.cumulative ?? 0)}
                            r={3.5}
                            className="fill-card stroke-series-2"
                            strokeWidth={2}
                        />
                    </>
                ) : (
                    masses.map((m) => (
                        <rect
                            key={m.k}
                            x={f.x(m.k) - step * 0.4}
                            y={f.y(m.probability)}
                            width={step * 0.8}
                            height={f.bottom - f.y(m.probability)}
                            className={m.k === k ? 'fill-series-2' : m.k < k ? 'fill-series-1' : 'fill-series-1/25'}
                        />
                    ))
                )}
                <Dot x={x} y={y} size={12} />
                <text
                    x={Math.max(f.left + 30, Math.min(f.right - 30, x))}
                    y={f.top - 11}
                    textAnchor="middle"
                    className="fill-ink font-mono text-xs font-bold"
                >
                    {cumulative ? percent(value) : 'k = ' + k}
                </text>
            </svg>
            <Track
                label={name + ' cutoff'}
                value={k}
                min={min}
                max={max}
                valueText={description}
                hint="Use the arrow keys to move one step or Home and End to reach either edge."
                style={{ top: 0, left: f.left, width: f.right - f.left, height: f.bottom + 22 }}
                onDrag={(fraction) =>
                    onChange(Math.max(min, Math.min(max, Math.round(min - 0.75 + fraction * (max - min + 1.5)))))
                }
                onKey={(key) => onChange(stepValue(k, key, { min, max, step: 1 }))}
            />
        </div>
    );
}

export function DiscreteProbability({ children, ...props }: Props & { children: ReactNode }) {
    const { k, probability, cumulative } = props.selected;
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <ProbabilityPlot {...props} cumulative={false} />
            {children}
            <ProbabilityPlot {...props} cumulative />
            <output className="flex flex-wrap justify-center gap-x-6 gap-y-1 rounded-2xl bg-paper-2 px-3 py-3 font-mono text-sm text-ink">
                <span>
                    P(X = {k}) <strong className="text-series-2">{percent(probability)}</strong>
                </span>
                <span>
                    P(X ≤ {k}) <strong className="text-series-1">{percent(cumulative)}</strong>
                </span>
            </output>
        </div>
    );
}
