import { Choices } from '@/components/controls/Choices';
import { Tex } from '@/components/math/Tex';
import { PairPlot } from '@/components/viz/PairPlot';
import { useUnits } from '@/hooks/useUnits';
import {
    type CorrelationState,
    type Pair,
    rankExamples,
    rankPairs,
    initialCounts,
    directionDraw,
    correlationStats,
    curved,
    patterns,
    scattered,
    pairsAtCorrelation,
    pairsAroundLine,
} from '@/lib/correlation';
import { axesOf, meanOf } from '@/lib/covariance';
import { snap } from '@/lib/spread';
import { displayAxis, measurement } from '@/lib/units';
import { CatCounts, ExpectedCounts } from './CorrelationTables';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

interface Props {
    state: CorrelationState;
    update: (change: Partial<CorrelationState>) => void;
}

const [weight, sleep] = axesOf('cats');

function Coefficient({ r, adjust }: { r: number | null; adjust?: (target: number) => void }) {
    if (r === null)
        return (
            <LessonText name="undefined-correlation" className="text-center text-sm">
                Correlation is undefined when either standard deviation is zero.
            </LessonText>
        );
    return (
        <div className="mx-auto flex w-full max-w-sm items-center gap-4 px-3">
            <div className="min-w-0 flex-1 font-mono text-xs text-ink-2">
                {adjust ? (
                    <input
                        type="range"
                        aria-label="Correlation"
                        className="block h-7 w-full cursor-pointer accent-series-1"
                        min={-1}
                        max={1}
                        step={0.01}
                        value={Math.round(r * 100) / 100}
                        onChange={(event) => adjust(event.currentTarget.valueAsNumber)}
                    />
                ) : (
                    <div className="relative my-2 h-1 rounded-full bg-rule">
                        <div className="absolute top-1/2 left-1/2 h-3 w-px -translate-y-1/2 bg-ink-3" />
                        <div
                            className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-ink bg-series-2"
                            style={{ left: `${(r + 1) * 50}%` }}
                        />
                    </div>
                )}
                <div aria-hidden="true" className="flex justify-between">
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
    const showRanks = state.step === 2;
    const source = pairsAtCorrelation(state);
    const pairs = source.map(({ x, y }) => ({ x: scale.value(x), y }));
    const { r } = correlationStats(pairs);
    const move = (index: number, point: Pair) => {
        const next = [...source];
        next[index] = { x: snap(weight, scale.source(point.x)), y: snap(sleep, point.y) };
        update({ pairs: next, target: undefined });
    };
    const draw = (from: Pair, to: Pair) => {
        const points = pairsAroundLine({ ...from, x: scale.source(from.x) }, { ...to, x: scale.source(to.x) });
        update({ pairs: points, target: undefined });
    };
    const plot = (
        <div className="flex min-w-0 flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
                {patterns.map((pattern) => (
                    <button
                        type="button"
                        key={pattern.label}
                        aria-pressed={
                            pattern.direction
                                ? r !== null && Math.sign(r) === pattern.direction && Math.abs(r) < 1
                                : pattern.pairs.every(({ x, y }, i) => source[i].x === x && source[i].y === y)
                        }
                        className="min-h-10 rounded-full border-2 border-rule px-4 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                        onClick={() =>
                            update(
                                pattern.direction
                                    ? directionDraw(pattern.direction, state.target)
                                    : { pairs: pattern.pairs, target: undefined },
                            )
                        }
                    >
                        {pattern.label}
                    </button>
                ))}
            </div>
            <Coefficient r={r} adjust={(target) => update({ target })} />
            <div className="w-full">
                <PairPlot
                    xAxis={xAxis}
                    yAxis={sleep}
                    pairs={pairs}
                    fit={r !== null}
                    onConnect={draw}
                    description={`Weight (${xAxis.unit}) and daily sleep (hours) for nine cats.`}
                    dragAxes="xy"
                    onMove={move}
                />
            </div>

            <LessonText name="hint-correlation-drag" className="text-center text-sm text-ink-2">
                Click two points or drag across the plot to draw a line. Drag a cat or use the arrow keys to move it.
            </LessonText>
        </div>
    );
    const zeroPairs = (state.curved ? curved : scattered).map(({ x, y }) => ({ x: scale.value(x), y }));
    const zeroPlot = (
        <div className="flex min-w-0 flex-col gap-3">
            <Choices
                label="Pairings"
                options={[
                    { key: 'curve', label: 'U-shape' },
                    { key: 'scatter', label: 'Scattered' },
                ]}
                selected={state.curved ? 'curve' : 'scatter'}
                onSelect={(key) => update({ curved: key === 'curve' })}
            />
            <Coefficient r={correlationStats(zeroPairs).r} />
            <PairPlot
                xAxis={xAxis}
                yAxis={sleep}
                pairs={zeroPairs}
                fit
                description={
                    state.curved
                        ? 'U-shaped relationship with zero correlation'
                        : 'Scattered points with zero correlation'
                }
            />
        </div>
    );
    const ranked = rankPairs(pairs);
    const rs = correlationStats(ranked).r;
    const dataPlot = (
        <div className="@container flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap justify-center gap-2">
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => update(directionDraw(Math.random() < 0.5 ? -1 : 1))}
                >
                    Generate data
                </button>
                {showRanks &&
                    rankExamples.map((example) => (
                        <button
                            type="button"
                            className="btn btn-sm"
                            key={example.label}
                            onClick={() => update({ pairs: example.pairs, target: undefined })}
                        >
                            {example.label}
                        </button>
                    ))}
            </div>
            {showRanks && (
                <LessonText name="hint-drag-ranks" className="text-center text-sm text-ink-2">
                    Drag a point in the first plot to see how its ranks change.
                </LessonText>
            )}
            <div className={showRanks ? 'grid min-w-0 gap-3 @xl:grid-cols-2' : 'min-w-0'}>
                <div className="min-w-0">
                    <output className="block text-center font-mono text-base font-bold text-ink">
                        Pearson’s r = {r?.toFixed(3) ?? 'undefined'}
                    </output>
                    <PairPlot
                        xAxis={xAxis}
                        yAxis={sleep}
                        pairs={pairs}
                        fit={r !== null}
                        dragAxes="xy"
                        onMove={move}
                        onConnect={draw}
                        description="Weight and sleep time for nine cats"
                    />
                </div>
                {showRanks && (
                    <div className="min-w-0">
                        <output className="block text-center font-mono text-base font-bold text-ink">
                            Spearman’s ρ = {rs?.toFixed(3) ?? 'undefined'}
                        </output>
                        <PairPlot
                            xAxis={{ ...weight, unit: 'rank', domain: [0.5, 9.5] }}
                            yAxis={{ ...sleep, unit: 'rank', domain: [0.5, 9.5] }}
                            pairs={ranked}
                            fit={rs !== null}
                            description="Weight rank and sleep rank for the same nine cats"
                        />
                    </div>
                )}
            </div>
        </div>
    );
    const { counts = initialCounts, reverse = false } = state;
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
                    label: 'Pearson’s r',
                    anchor: 'pearsons-r',
                    previousAnchor: ['from-covariance-to-r', 'two-numbers', 'zero-correlation'],
                    title: 'Pearson’s r',
                    figure: null,
                    slots: {
                        plot: dataPlot,
                        calculation: <Calculation pairs={pairs} unit={xAxis.unit} />,
                        zeroPlot,
                    },
                },
                {
                    label: 'Spearman’s rho',
                    anchor: 'spearmans-rho',
                    title: 'Spearman’s ρ',
                    figure: null,
                    slots: { plot: dataPlot, rankCalculation: <Calculation pairs={ranked} /> },
                },
                {
                    label: 'Phi',
                    previousAnchor: 'two-categories',
                    title: 'Phi (φ)',
                    figure: null,
                    slots: { counts: <CatCounts counts={counts} reverse={reverse} update={update} /> },
                },
                {
                    label: 'Cramér’s V',
                    anchor: 'cramers-v',
                    title: 'Cramér’s V',
                    figure: null,
                    slots: {
                        split: <CatCounts counts={counts} reverse={reverse} update={update} split />,
                        chiSquare: <ExpectedCounts counts={counts} reverse={reverse} />,
                    },
                },
                {
                    label: 'Other methods',
                    title: 'Other measures of association',
                    figure: null,
                },
            ]}
            current={state.step}
            onChange={(step) => update({ step })}
        />
    );
}

function Calculation({ pairs, unit }: { pairs: Pair[]; unit?: string }) {
    const { sdx, sdy, covariance, r } = correlationStats(pairs);
    const mx = meanOf(pairs.map((p) => p.x));
    const my = meanOf(pairs.map((p) => p.y));
    const fixed = (v: number) => String(+v.toFixed(3));
    const n = pairs.length;
    return (
        <div className="min-w-0 rounded-2xl bg-paper-2 px-3 py-3 text-center">
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-sm">
                <span>
                    Cov ≈ {fixed(covariance)} {unit && unit + '·h'}
                </span>
                <span>
                    SDₓ ≈ {fixed(sdx)} {unit}
                </span>
                <span>
                    SDᵧ ≈ {fixed(sdy)} {unit && 'h'}
                </span>
            </div>
            {r === null ? (
                <output>Undefined · A standard deviation is zero.</output>
            ) : (
                <Tex display className="overflow-x-auto">
                    {String.raw`${unit ? 'r' : '\\rho'}\approx\frac{${fixed(covariance)}}{${fixed(sdx)}\times ${fixed(sdy)}}\approx ${fixed(r)}`}
                </Tex>
            )}
            <details className="text-sm">
                <summary className="cursor-pointer py-1 font-semibold">
                    {unit ? 'Show the covariance calculation' : 'Show the ranks and their covariance'}
                </summary>
                <div className="overflow-x-auto">
                    <table className="mx-auto w-full text-right font-mono text-xs sm:text-sm">
                        <thead>
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col">{unit ? 'x' : 'Rₓ'}</th>
                                <th scope="col">{unit ? 'y' : 'Rᵧ'}</th>
                                <th scope="col">{unit ? 'x − x̄' : 'Rₓ − ' + mx}</th>
                                <th scope="col">{unit ? 'y − ȳ' : 'Rᵧ − ' + my}</th>
                                <th scope="col">Product</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pairs.map(({ x, y }, i) => (
                                <tr className="border-t border-rule" key={i}>
                                    <th scope="row">{i + 1}</th>
                                    {[x, y, x - mx, y - my, (x - mx) * (y - my)].map((v, j) => (
                                        <td key={j} className="py-1 pl-2">
                                            {fixed(v)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Tex
                    display
                    className="overflow-x-auto"
                >{String.raw`\operatorname{Cov}\approx\frac{${fixed(n * covariance)}}{${n}}\approx ${fixed(covariance)}`}</Tex>
            </details>
        </div>
    );
}
