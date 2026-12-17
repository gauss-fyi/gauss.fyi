import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { PairPlot } from '@/components/viz/PairPlot';
import { useUnits } from '@/hooks/useUnits';
import { type CorrelationState, correlationStats, curved, patterns, scattered } from '@/lib/correlation';
import { axesOf } from '@/lib/covariance';
import { snap } from '@/lib/spread';
import { displayAxis, measurement } from '@/lib/units';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

interface Props {
    state: CorrelationState;
    update: (change: Partial<CorrelationState>) => void;
}

const [weight, sleep] = axesOf('cats');

function Coefficient({ r }: { r: number | null }) {
    if (r === null)
        return (
            <LessonText name="undefined-correlation" className="text-center text-sm">
                Correlation is undefined when either standard deviation is zero.
            </LessonText>
        );
    return (
        <div className="mx-auto flex w-full max-w-sm items-center gap-4 px-3">
            <div className="flex-1 font-mono text-xs text-ink-2" aria-hidden="true">
                <div className="relative my-2 h-1 rounded-full bg-rule">
                    <div className="absolute top-1/2 left-1/2 h-3 w-px -translate-y-1/2 bg-ink-3" />
                    <div
                        className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-ink bg-series-2"
                        style={{ left: `${(r + 1) * 50}%` }}
                    />
                </div>
                <div className="flex justify-between">
                    <span>−1</span>
                    <span>0</span>
                    <span>+1</span>
                </div>
            </div>
            <output className="min-w-[10ch] text-right font-mono text-lg font-bold text-ink">
                r {Number.isInteger(r) ? '=' : '≈'} {r.toFixed(3).replace('-', '−')}
            </output>
        </div>
    );
}

export function CorrelationWalkthrough({ state, update }: Props) {
    const units = useUnits();
    const xAxis = displayAxis(units, weight);
    const scale = measurement(units, weight.unit);
    const compare = state.step === 2;
    const source = compare ? (state.curved ? curved : scattered) : state.pairs;
    const pairs = source.map(({ x, y }) => ({ x: scale.value(x), y }));
    const { sdx, sdy, covariance, r } = correlationStats(pairs);
    const move = (index: number, point: { x: number; y: number }) => {
        const next = [...state.pairs];
        next[index] = { x: snap(weight, scale.source(point.x)), y: snap(sleep, point.y) };
        update({ pairs: next });
    };
    const plot = (
        <div className="flex min-w-0 flex-col items-center gap-3">
            {compare ? (
                <Choices
                    label="Pairings"
                    options={[
                        { key: 'curve', label: 'U-shape' },
                        { key: 'scatter', label: 'Scattered' },
                    ]}
                    selected={state.curved ? 'curve' : 'scatter'}
                    onSelect={(key) => update({ curved: key === 'curve' })}
                />
            ) : (
                <div className="flex flex-wrap justify-center gap-2">
                    {patterns.map((pattern) => (
                        <button
                            type="button"
                            key={pattern.label}
                            aria-pressed={pattern.pairs.every(({ x, y }, i) => source[i].x === x && source[i].y === y)}
                            className="min-h-10 rounded-full border-2 border-rule px-4 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                            onClick={() => update({ pairs: pattern.pairs })}
                        >
                            {pattern.label}
                        </button>
                    ))}
                </div>
            )}
            <Coefficient r={r} />
            <div className="w-full">
                <PairPlot
                    xAxis={xAxis}
                    yAxis={sleep}
                    pairs={pairs}
                    fit={r !== null}
                    description={`Weight (${xAxis.unit}) and daily sleep (hours) for nine cats${compare ? (state.curved ? ', U-shaped pattern' : ', scattered pattern') : ''}.`}
                    dragAxes="xy"
                    onMove={compare ? undefined : move}
                />
            </div>
            {!compare && (
                <LessonText name="hint-correlation-drag" className="text-center text-sm text-ink-2">
                    Drag a point or select it and use the arrow keys.
                </LessonText>
            )}
        </div>
    );
    const calculation = (
        <div className="rounded-2xl bg-paper-2 px-2 py-3 text-center">
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-sm">
                <span>
                    Cov = {covariance.toFixed(3)} {xAxis.unit}·h
                </span>
                <span>
                    SDₓ = {sdx.toFixed(3)} {xAxis.unit}
                </span>
                <span>SDᵧ = {sdy.toFixed(3)} h</span>
            </div>
            {r !== null && (
                <Tex
                    display
                    className="overflow-x-auto"
                >{String.raw`r\approx\frac{${covariance.toFixed(3)}}{${sdx.toFixed(3)}\times ${sdy.toFixed(3)}}\approx ${r.toFixed(3)}`}</Tex>
            )}
        </div>
    );
    return (
        <Walkthrough
            steps={[
                {
                    label: 'Direction and strength',
                    title: 'What does correlation tell us?',
                    figure: null,
                    slots: { plot },
                },
                {
                    label: 'From covariance to r',
                    title: 'Correlation stays between −1 and 1',
                    figure: null,
                    slots: { calculation, plot },
                },
                {
                    label: 'Zero correlation',
                    title: 'Two variables can be related when r is zero',
                    figure: null,
                    slots: { plot },
                },
            ]}
            current={state.step}
            onChange={(step) => update({ step })}
        />
    );
}
