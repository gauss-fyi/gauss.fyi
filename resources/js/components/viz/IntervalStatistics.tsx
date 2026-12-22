import { useMemo } from 'react';
import type { Stats } from '@/lib/stats';
import { studentCurve } from '@/lib/studentT';
import { Axes, Curve, frame } from './chart';
import { useWidth } from './useWidth';
import type { intervalStatistics } from '@/lib/catSampling';

interface Props {
    stats: Stats;
    df: number;
    critical: number;
    data: ReturnType<typeof intervalStatistics>;
    current: number;
}

const decimal = (x: number) => x.toFixed(3).replace('-', '−');

export function IntervalStatistics({ stats, df, critical, data, current }: Props) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const { bins, edge, step, count, excluded, central } = data;
    const curve = useMemo(() => studentCurve(stats, df, 0, 1, edge), [stats, df, edge]);
    const percent = 100 / Math.max(1, count);
    const peak = Math.max(Math.max(...bins) * percent, Math.max(...curve.density) * step * 100);
    const top = Math.ceil(peak / 4) * 4;
    const height = 192;
    const f = frame(width, height, [-edge, edge], [0, top], { left: 41, right: 23, top: 22, bottom: 28 });
    const binWidth = (f.right - f.left) / bins.length;
    const tick = (edge - step) / 2;
    const clamp = (x: number) => Math.min(f.right, Math.max(f.left, f.x(x)));
    const points = Array.from(curve.xs, (x, i): [number, number] => [f.x(x), f.y(100 * step * curve.density[i])]);
    return (
        <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-ink-2">
                <span>Test statistics</span>
                <span className="flex items-center gap-1">
                    <span className="w-5 border-t-2 border-ink" /> t (df = {df})
                </span>
            </div>
            <div ref={ref} className="relative" style={{ height }}>
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0"
                    role="img"
                    aria-label={`Histogram of ${count.toLocaleString('en-US')} t-statistics with the t-distribution for ${df} degrees of freedom. Critical values ±${decimal(critical)}. Red bars represent missed intervals.`}
                >
                    <Axes
                        frame={f}
                        xTicks={[-2 * tick, -tick, 0, tick, 2 * tick]}
                        yTicks={[0, top / 2, top]}
                        xLabel=""
                        yLabel=""
                        rules={[top / 2, top]}
                        formatY={(v) => v + '%'}
                        formatX={(v) =>
                            (Math.abs(v) === 2 * tick ? (v < 0 ? '≤' : '≥') : '') +
                            String(+v.toFixed(1)).replace('-', '−')
                        }
                    />
                    {bins.map((value, i) => {
                        const y = f.y(value * percent);
                        const tail = i < bins.length / 2 - central || i >= bins.length / 2 + central;
                        return (
                            <rect
                                key={i}
                                x={f.left + i * binWidth + 0.5}
                                y={y}
                                width={Math.max(1, binWidth - 1)}
                                height={f.bottom - y}
                                className={tail ? 'fill-red/90' : 'fill-series-1/75'}
                            />
                        );
                    })}
                    <Curve points={points} width={2} />
                    {[-critical, critical].map((c) => (
                        <g key={c}>
                            <path
                                d={`M${f.x(c)} 18 V${f.bottom}`}
                                strokeDasharray="4 3"
                                className="stroke-ink"
                                strokeWidth={1.5}
                            />
                            <text
                                x={f.x(0) + Math.sign(c) * Math.max(27, f.x(critical) - f.x(0))}
                                y={12}
                                textAnchor="middle"
                                className="fill-ink font-mono text-[11px] font-semibold"
                            >
                                {c > 0 ? '+' : ''}
                                {decimal(c)}
                            </text>
                        </g>
                    ))}
                    {Number.isFinite(current) && (
                        <circle
                            cx={clamp(current)}
                            cy={f.bottom}
                            r={4.5}
                            strokeWidth={2}
                            className={
                                Math.abs(current) > critical ? 'fill-red stroke-ink' : 'fill-series-1 stroke-ink'
                            }
                        />
                    )}
                </svg>
            </div>
            {excluded > 0 && (
                <div className="text-center text-xs text-ink-2">
                    Undefined t (SE = 0) · {excluded.toLocaleString('en-US')}
                </div>
            )}
        </div>
    );
}
