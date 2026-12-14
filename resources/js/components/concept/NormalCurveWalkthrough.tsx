import { useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Stepper } from '@/components/controls/Stepper';
import { Derivation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';
import { NormalPlot, ExponentPlot, NormalHeights, heights } from '@/components/viz/NormalPlot';
import { Readout } from '@/components/viz/chart';
import { useStats } from '@/hooks/useStats';
import {
    AXIS,
    BELL_Z,
    MEAN,
    SD,
    X,
    Z,
    type NormalState,
    areaFactor,
    bellHeight,
    decimal,
    defaults,
    formulaCurve,
    logLikelihood,
    normalExponent,
    xRange,
} from '@/lib/normalCurve';
import type { Stats } from '@/lib/stats';
import { LessonText } from './LessonText';
import { type Step, Walkthrough } from './Walkthrough';

interface Props {
    state: NormalState;
    update: (change: Partial<NormalState>) => void;
}

const row = 'flex flex-wrap items-center justify-center gap-3';
const stack = 'flex min-w-0 flex-col gap-4 py-2';
const options = (labels: string[]) => labels.map((label, i) => ({ key: String(i), label }));
const fmt = (v: number) => String(Number(v.toFixed(5)));
const signed = (v: number) => (v < 0 ? `(${v})` : String(v));
const texDecimal = (v: number) => decimal(v).replace(/e(-?\d+)/, String.raw`\times 10^{$1}`);

function Calculation({ mean, sd, x, height }: { mean: number; sd: number; x: number; height: number }) {
    const d = x - mean;
    const multiplier = 1 / (sd * Math.sqrt(2 * Math.PI));
    const exponential = Math.exp(-(d * d) / (2 * sd * sd));
    return (
        <Derivation
            className="max-[400px]:px-2"
            lines={[
                String.raw`f(${x})&=\frac{1}{${sd}\sqrt{2\pi}}\,e^{-\frac{(${x}-${signed(mean)})^2}{2\,\cdot\,${sd}^2}}`,
                String.raw`&=\frac{1}{${sd}\sqrt{2\pi}}\,e^{-\frac{${fmt(d * d)}}{${fmt(2 * sd * sd)}}}`,
                String.raw`&\approx ${texDecimal(multiplier)}\times ${texDecimal(exponential)}`,
                String.raw`&\approx ${texDecimal(height)}`,
            ]}
        />
    );
}

function AxisLimit({
    label,
    value,
    min,
    max,
    onChange,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
}) {
    const [draft, setDraft] = useState<string | null>(null);
    const decrease = Number((value - 1).toFixed(1));
    const increase = Number((value + 1).toFixed(1));
    return (
        <Stepper
            label={label}
            decreaseLabel={`Decrease ${label.toLowerCase()}`}
            increaseLabel={`Increase ${label.toLowerCase()}`}
            onDecrease={() => onChange(decrease)}
            onIncrease={() => onChange(increase)}
            canDecrease={decrease >= min}
            canIncrease={increase <= max}
            value={
                <input
                    type="number"
                    aria-label={label}
                    min={min}
                    max={max}
                    step={AXIS.step}
                    value={draft ?? value}
                    onChange={(event) => setDraft(event.target.value)}
                    onBlur={(event) => {
                        const next = event.target.valueAsNumber;
                        if (Number.isFinite(next)) onChange(next);
                        setDraft(null);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') event.currentTarget.blur();
                        if (event.key === 'Escape') setDraft(null);
                    }}
                    className="w-16 appearance-none rounded-lg border-2 border-rule bg-card px-1 py-0.5 text-center font-mono text-ink tabular-nums focus:border-ink max-lg:text-base sm:w-20 [&::-webkit-inner-spin-button]:appearance-none"
                />
            }
        />
    );
}

function Explore({ stats, state, update, mode }: Props & { stats: Stats; mode: 'curve' | 'height' | 'distance' }) {
    const { mean, sd, x, xMin, xMax } = state;
    const range = xRange(state);

    const z = (x - mean) / sd;
    const density = heights(stats, mean, sd, [x])[0];
    const select = (v: number) => update({ x: v });
    const showReference = mode === 'curve' && (mean !== defaults.mean || sd !== defaults.sd);
    const markers = mode === 'curve' ? { onMove: update } : { observations: [x], onPick: select };
    return (
        <div className={stack}>
            <NormalPlot
                stats={stats}
                mean={mean}
                sd={sd}
                range={range}
                reference={showReference ? defaults : undefined}
                {...markers}
            />
            {mode !== 'curve' && (
                <div className={row}>
                    <NumberControl label="x" {...range} value={x} onChange={select} />
                    {mode === 'height' && <Readout items={[['Height', decimal(density)]]} />}
                </div>
            )}
            <div className={row}>
                <NumberControl label="Mean (μ)" {...MEAN} value={mean} onChange={(v) => update({ mean: v })} />
                <NumberControl label="Standard deviation (σ)" {...SD} value={sd} onChange={(v) => update({ sd: v })} />
            </div>
            <div className={row}>
                <AxisLimit
                    label="Minimum x"
                    value={xMin}
                    min={AXIS.min}
                    max={Number((mean - AXIS.step).toFixed(1))}
                    onChange={(xMin) => update({ xMin })}
                />
                <AxisLimit
                    label="Maximum x"
                    value={xMax}
                    min={Number((mean + AXIS.step).toFixed(1))}
                    max={AXIS.max}
                    onChange={(xMax) => update({ xMax })}
                />
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                        update({
                            mean: 0,
                            sd: 1,
                            x: 1,
                            xMin: defaults.xMin,
                            xMax: defaults.xMax,
                            lower: defaults.lower,
                            upper: defaults.upper,
                        })
                    }
                >
                    Reset
                </button>
            </div>
            {showReference && (
                <LessonText name="normal-reference" className="text-center text-sm text-ink-2">
                    The dashed curve shows the standard normal distribution.
                </LessonText>
            )}
            {mode === 'height' && <Calculation mean={mean} sd={sd} x={x} height={density} />}
            {mode === 'distance' && (
                <Derivation
                    lines={[
                        String.raw`z&=\frac{x-\mu}{\sigma}`,
                        String.raw`&=\frac{${x}-${signed(mean)}}{${sd}}`,
                        String.raw`&=\frac{${fmt(x - mean)}}{${sd}}`,
                        String.raw`&\approx ${decimal(z)}`,
                        String.raw`z^2&\approx ${decimal(z * z)}`,
                    ]}
                />
            )}
        </div>
    );
}

function Interval({ stats, state, update }: Props & { stats: Stats }) {
    const { mean, sd, lower, upper } = state;
    const range = xRange(state);
    // In the right tail, use symmetry to avoid subtracting two CDFs rounded to one.
    const a = (lower - mean) / sd,
        b = (upper - mean) / sd;
    const [lo, hi] = stats.normal_cdf_grid(Float64Array.from(a > 0 ? [-b, -a] : [a, b]));
    const percent = (hi - lo) * 100;
    const result =
        lower === upper
            ? '=0'
            : percent < 0.01
              ? '<0.01'
              : percent > 99.99
                ? '>99.99'
                : String.raw`\approx ${percent.toFixed(2)}`;
    const density =
        mean === 0 && sd === 1
            ? String.raw`\frac{1}{\sqrt{2\pi}}\,e^{-x^2/2}`
            : String.raw`\frac{1}{${sd}\sqrt{2\pi}}\,e^{-\frac{(x-${signed(mean)})^2}{2\,\cdot\,${sd}^2}}`;
    return (
        <div className={stack}>
            <NormalPlot
                stats={stats}
                mean={mean}
                sd={sd}
                range={range}
                interval={[lower, upper]}
                onInterval={(lower, upper) => update({ lower, upper })}
            />
            <div className={row}>
                <NumberControl
                    label="From"
                    {...range}
                    max={upper}
                    value={lower}
                    onChange={(v) => update({ lower: v })}
                />
                <NumberControl label="To" {...range} min={lower} value={upper} onChange={(v) => update({ upper: v })} />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-3 rounded-2xl bg-paper-2 px-2 py-5 text-sm text-ink sm:text-base">
                <Tex>{String.raw`P(${lower}\le X\le ${upper})`}</Tex>
                <Tex>{String.raw`\displaystyle =\int_{${lower}}^{${upper}} ${density}\,dx`}</Tex>
                <Tex>{String.raw`${result}\%`}</Tex>
            </div>
        </div>
    );
}

function Exponent({ state, update }: Props) {
    const { z } = state;
    const select = (value: number) => update({ z: value });
    return (
        <div className={stack}>
            <ExponentPlot z={z} onChange={select} />
            <div className={row}>
                <NumberControl label="z" {...Z} value={z} onChange={select} />
                <Tex className="text-lg text-ink">{String.raw`-\frac{z^2}{2}=-\frac{${signed(z)}^2}{2}=${fmt(normalExponent(z))}`}</Tex>
            </div>
        </div>
    );
}

function BellHeights({ state, update }: Props) {
    const z = state.bellZ;
    const select = (value: number) => update({ bellZ: value });
    return (
        <div className={stack}>
            <NormalHeights z={z} onChange={select} />
            <div className={row}>
                <NumberControl label="z" {...BELL_Z} value={z} onChange={select} />
                <Tex className="text-base text-ink sm:text-lg">{String.raw`e^{-z^2/2}=e^{-\frac{${signed(z)}^2}{2}}\approx ${decimal(bellHeight(z))}`}</Tex>
            </div>
        </div>
    );
}

function Area({ stats, state, update }: Props & { stats: Stats }) {
    const { width, divisor } = state;
    const factor = areaFactor(width, divisor);
    const formula = ['1', String.raw`\sqrt{2\pi}`, String.raw`\sigma\sqrt{2\pi}`][divisor];
    return (
        <div className={stack}>
            <Choices
                label="Scale the heights"
                options={options(['Original heights', 'Divide by √(2π)', 'Divide by σ√(2π)'])}
                selected={String(divisor)}
                onSelect={(key) => update({ divisor: Number(key) })}
            />
            <NormalPlot stats={stats} mean={0} sd={width} factor={factor} shade />
            <div className={row}>
                <NumberControl
                    label="Standard deviation (σ)"
                    {...SD}
                    value={width}
                    onChange={(v) => update({ width: v })}
                    presets={[1, 2]}
                />
                <Readout items={[['Total area', fmt(factor)]]} />
            </div>
            <Tex
                display
                className="text-ink"
            >{String.raw`\text{Area}=\frac{${width}\sqrt{2\pi}}{${formula.replace('\\sigma', String(width))}}${divisor === 0 ? '\\approx' : '='}${fmt(factor)}`}</Tex>
        </div>
    );
}

function Pieces({ stats, state, update }: Props & { stats: Stats }) {
    const { omit, formulaSd } = state;
    const { mean, sd, factor } = formulaCurve(state);
    const reference = mean === 1 && sd === formulaSd && factor === 1 ? undefined : { mean: 1, sd: formulaSd };
    const sigma = String.raw`\textcolor{#337ecc}{${formulaSd}}`;
    const multiplier = omit === 3 ? '' : String.raw`\frac{1}{${sigma}\sqrt{2\pi}}`;
    const term = omit === 1 ? 'x' : String.raw`(x-\textcolor{#168357}{1})`;
    const exponent = omit === 2 ? '2' : String.raw`2\cdot${sigma}^2`;
    return (
        <div className={stack}>
            <Choices
                label="Parts of the formula"
                options={options(['Full formula', 'Omit centering', 'Omit scaling in z', 'Omit the factor in front'])}
                selected={String(omit)}
                onSelect={(key) => update({ omit: Number(key) })}
            />
            <Tex display className="text-ink">{String.raw`${multiplier}e^{-\frac{${term}^2}{${exponent}}}`}</Tex>
            <NormalPlot stats={stats} mean={mean} sd={sd} factor={factor} reference={reference} shade />
            <div className={row}>
                <NumberControl
                    label="Standard deviation (σ)"
                    {...SD}
                    value={formulaSd}
                    onChange={(v) => update({ formulaSd: v })}
                    presets={[1, 1.5, 2]}
                />
            </div>
            <div className={row}>
                <Readout
                    items={[
                        ['Center', mean],
                        ['Width (σ)', sd],
                        ['Total area', fmt(factor)],
                    ]}
                />
            </div>
            {reference && (
                <LessonText name="normal-complete" className="text-center text-sm">
                    The dashed curve uses the full formula with a mean of 1 and a standard deviation of <>{formulaSd}</>
                    .
                </LessonText>
            )}
        </div>
    );
}

const observations = [0, 1, 2];

function Likelihood({ stats, state, update, sample }: Props & { stats: Stats; sample?: Float64Array }) {
    const many = sample !== undefined;
    const range = many ? X : xRange(state);
    const points = many ? observations : [state.x];
    const sd = many ? 1 : state.sd;
    const mean = many ? state.trial : state.candidate;
    const best = many ? 1 : state.x;
    const values = sample ?? heights(stats, mean, sd, points);
    const product = values.reduce((acc, y) => acc * y, 1);
    const change = (v: number) => update(many ? { trial: v } : { candidate: v });
    return (
        <div className={stack}>
            <div className={row}>
                <Readout
                    items={[
                        [many ? 'Observations' : 'Observation', points.join(', ')],
                        ['σ', sd],
                    ]}
                />
                <NumberControl
                    label="Candidate mean (μ)"
                    {...(many ? { min: -1, max: 3, step: 0.05 } : range)}
                    value={mean}
                    onChange={change}
                />
            </div>
            <NormalPlot stats={stats} mean={mean} sd={sd} range={range} observations={points} />
            <div className={row}>
                <Readout items={points.map((x, i) => [`f(${x})`, decimal(values[i])])} />
                <button type="button" className="btn btn-sm" onClick={() => change(best)}>
                    Maximize likelihood
                </button>
            </div>
            <Derivation
                className="max-[400px]:px-2"
                lines={
                    many
                        ? [
                              String.raw`L(${mean})&= f(0)\,f(1)\,f(2)`,
                              String.raw`&\approx ${Array.from(values, texDecimal).join('\\cdot ')}`,
                              String.raw`&\approx ${texDecimal(product)}`,
                          ]
                        : [String.raw`L(${mean})&= f(${state.x})\approx ${texDecimal(product)}`]
                }
            />
        </div>
    );
}

export function NormalCurveWalkthrough(props: Props) {
    const stats = useStats();
    const live = stats && { ...props, stats };
    const loading = <div role="status">Loading curve…</div>;
    const { trial } = props.state;
    const sample = useMemo(() => stats && heights(stats, trial, 1, observations), [stats, trial]);
    const logSum = sample ? logLikelihood(sample) : null;
    const height = live ? <Explore {...live} mode="height" /> : loading;
    const interval = live ? <Interval {...live} /> : loading;
    const steps: Step[] = [
        {
            label: 'The normal curve',
            title: 'What determines the shape of a normal curve?',
            figure: null,
            slots: { curve: live ? <Explore {...live} mode="curve" /> : loading },
        },
        {
            label: 'Height and probability',
            title: 'How do we calculate the height of the curve?',
            figure: null,
            slots: {
                standardHeights: stats ? <NormalHeights stats={stats} /> : loading,
                practice: (
                    <div className="flex min-w-0 flex-col gap-3">
                        <LessonText as="h3" name="normal-practice" className="mt-3 text-lg font-semibold text-ink">
                            Calculate density heights
                        </LessonText>
                        <LessonText name="normal-height-hint">
                            Click or tap the curve to see how we calculate its height at that point.
                        </LessonText>
                        {height}
                        <LessonText as="h3" name="normal-probabilities" className="mt-3 text-lg font-semibold text-ink">
                            Calculate probabilities
                        </LessonText>
                        <LessonText name="normal-interval-hint">
                            Move the two ends of the interval closer together. At a single point the width is zero, so
                            the probability is zero even at the peak of the curve.
                        </LessonText>
                        {interval}
                    </div>
                ),
                // Older revisions and saved drafts place the two calculators separately.
                height,
                interval,
            },
        },
        {
            anchor: 'distance-from-the-mean',
            label: 'Deviation from the mean',
            title: 'The deviation of x from the mean',
            figure: null,
            slots: { distance: live ? <Explore {...live} mode="distance" /> : loading },
        },
        {
            anchor: 'the-bell-shape',
            label: 'Making it bell shaped',
            title: 'Where does the bell shape come from?',
            level: 'Intermediate',
            figure: null,
            slots: {
                shape: <Exponent {...props} />,
                bellHeights: <BellHeights {...props} />,
            },
        },
        {
            anchor: 'the-area-under-the-curve',
            label: 'To a probability distribution',
            title: 'Why do we divide by σ√(2π) to scale to a probability distribution?',
            level: 'Intermediate',
            figure: null,
            slots: { area: live ? <Area {...live} /> : loading },
        },
        {
            label: 'The complete formula',
            title: 'How do the pieces fit together?',
            figure: null,
            slots: { pieces: live ? <Pieces {...live} /> : loading },
        },
        {
            anchor: 'likelihood',
            label: 'Likelihood connection',
            title: 'How do we use the height to estimate a mean?',
            level: 'Intermediate',
            figure: null,
            slots: {
                one: live ? <Likelihood {...live} /> : loading,
                many: live && sample ? <Likelihood {...live} sample={sample} /> : loading,
                logSum:
                    sample && logSum !== null ? (
                        <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-paper-2 px-2 py-5 text-sm text-ink sm:text-base">
                            {Array.from(sample, (value, i) => (
                                <Tex key={i}>{String.raw`${i ? '+\\,' : ''}\ln(${decimal(value)})`}</Tex>
                            ))}
                            <Tex>{String.raw`\approx ${decimal(logSum)}`}</Tex>
                        </div>
                    ) : (
                        loading
                    ),
                exponentiate:
                    logSum !== null ? (
                        <Derivation
                            lines={[String.raw`e^{${decimal(logSum)}}&\approx ${texDecimal(Math.exp(logSum))}`]}
                        />
                    ) : (
                        loading
                    ),
            },
        },
    ];
    return <Walkthrough steps={steps} current={props.state.step} onChange={(step) => props.update({ step })} />;
}
