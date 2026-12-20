import { useUnits } from '@/hooks/useUnits';
import { displayAxis, measurement } from '@/lib/units';
import { useMemo, useState } from 'react';

import { Choices } from '@/components/controls/Choices';
import { Field } from '@/components/controls/Field';
import { Select } from '@/components/controls/Select';
import { Stepper } from '@/components/controls/Stepper';
import { Derivation, relation } from '@/components/math/Derivation';
import { CritterIcon } from '@/components/viz/Critters';
import { type Column, DataFrame, columnName } from '@/components/viz/DataFrame';
import { PairPlot } from '@/components/viz/PairPlot';
import {
    type CovarianceState,
    PAIR_SIZES,
    SCATTER,
    axesOf,
    covarianceOf,
    deviation,
    meanOf,
    pairsOf,
} from '@/lib/covariance';
import { type Critter, type CritterId, SUBJECTS, fixed } from '@/lib/spread';

import { LessonText } from './LessonText';
import { DataStrip } from './DataStrip';
import { type Step, Walkthrough } from './Walkthrough';

interface Props {
    state: CovarianceState;
    update: (change: Partial<CovarianceState>) => void;
}

type Pair = { x: number; y: number };

// What covariance is, built slowly from pairs of measures on the same critters:
// each critter as a point, its place relative to both means, whether its two
// deviations agree, their product, the average of the products, and the
// covariance of a measure with itself, which is its variance.
export function CovarianceWalkthrough({ state, update }: Props) {
    const units = useUnits();
    const [xAxis, yAxis] = axesOf(state.critter).map((axis) => displayAxis(units, axis));
    const pairs = useMemo(() => {
        const [x, y] = axesOf(state.critter).map((axis) => measurement(units, axis.unit));
        return pairsOf(state).map((pair) => ({ x: x.value(pair.x), y: y.value(pair.y) }));
    }, [state, units]);
    const n = pairs.length;
    const mx = meanOf(pairs.map((pair) => pair.x));
    const my = meanOf(pairs.map((pair) => pair.y));
    const covariance = covarianceOf(pairs);
    const sdx = Math.sqrt(pairs.reduce((sum, pair) => sum + (pair.x - mx) ** 2, 0) / n);
    const sdy = Math.sqrt(pairs.reduce((sum, pair) => sum + (pair.y - my) ** 2, 0) / n);
    const correlation = sdx > 0 && sdy > 0 ? covariance / (sdx * sdy) : 0;
    const xPlaces = xAxis.digits + 1;
    const yPlaces = yAxis.digits + 1;
    // Products keep as many decimal places as the more precise deviation.
    const productPlaces = Math.max(xPlaces, yPlaces);
    const productUnit = `${xAxis.unit}·${yAxis.unit}`;
    const one = xAxis.one;
    const many = xAxis.many;
    const [selected, setSelected] = useState(0);
    const chosen = Math.min(selected, n - 1);
    const focus = pairs[chosen];
    const dx = deviation(focus.x, mx);
    const dy = deviation(focus.y, my);
    const atMean = [dx === 0 && xAxis.measure, dy === 0 && yAxis.measure].filter(Boolean).join(' and ');

    const drawAgain = () => update({ seed: (state.seed + 1) % 1_000_000 });
    const line = { left: state.left, right: state.right };
    const description = `${n} ${many} plotted by ${xAxis.measure} (${xAxis.unit}) across and ${yAxis.measure} (${yAxis.unit}) up`;
    const plot = (extra: Partial<Parameters<typeof PairPlot>[0]>, what: string) => (
        <PairPlot xAxis={xAxis} yAxis={yAxis} pairs={pairs} description={`${description}, ${what}.`} {...extra} />
    );
    const pick = { selected: chosen, onSelect: setSelected };
    const axes: [string, Critter][] = [
        ['X', xAxis],
        ['Y', yAxis],
    ];

    const idColumn: Column<Pair> = {
        name: columnName(one, 'id'),
        value: (_, i) => i + 1,
        muted: true,
        sortBy: (_, i) => i,
    };
    const valueColumns: Column<Pair>[] = [
        {
            name: columnName(xAxis.measure, xAxis.unit),
            value: (pair) => fixed(pair.x, xAxis.digits),
            align: 'right',
            sortBy: (pair) => pair.x,
        },
        {
            name: columnName(yAxis.measure, yAxis.unit),
            value: (pair) => fixed(pair.y, yAxis.digits),
            align: 'right',
            sortBy: (pair) => pair.y,
        },
    ];
    const deviationColumns: Column<Pair>[] = [
        {
            name: `${columnName(xAxis.measure)}_deviation`,
            value: (pair) => fixed(pair.x - mx, xPlaces),
            align: 'right',
            sortBy: (pair) => pair.x - mx,
        },
        {
            name: `${columnName(yAxis.measure)}_deviation`,
            value: (pair) => fixed(pair.y - my, yPlaces),
            align: 'right',
            sortBy: (pair) => pair.y - my,
        },
    ];

    // The chosen critter in words: how far it sits from each mean, and which way.
    const placed = (value: number, places: number, axis: Critter) =>
        compared(axis.measure, value >= 0, `${fixed(Math.abs(value), places)} ${axis.unit}`);
    const xWords = placed(dx, xPlaces, xAxis);
    // "is 4.7 cm shorter and 0.26 kg lighter": a second "is" is dropped.
    const yWords = placed(dy, yPlaces, yAxis).replace(/^is /, xWords.startsWith('is ') ? '' : 'is ');

    const steps: Step[] = [
        {
            label: 'Generate data',
            title: 'Generate some data',
            figure: (
                <div className="flex flex-col gap-5">
                    <Field editKey="pick-a-subject" heading="Pick a subject">
                        <Choices
                            label="Subject"
                            options={SUBJECTS.map((option) => ({
                                key: option.id,
                                label: capitalize(option.many),
                                icon: <CritterIcon id={option.id} size={24} />,
                            }))}
                            selected={state.critter}
                            onSelect={(key) => update({ critter: key as CritterId })}
                        />
                    </Field>
                    <Field editKey="two-measures" heading="Two measures">
                        <dl className="flex flex-wrap gap-2 text-sm">
                            {axes.map(([axis, measure]) => (
                                <div
                                    key={axis}
                                    className="flex items-center gap-2 rounded-full border-2 border-rule bg-card py-1 pr-4 pl-1.5"
                                >
                                    <dt className="grid size-6 place-items-center rounded-full border-[1.5px] border-ink-2 font-mono text-xs leading-none text-ink">
                                        {axis}
                                    </dt>
                                    <dd className="font-semibold text-ink">
                                        {capitalize(measure.measure)} ({measure.unit})
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </Field>
                    <Field
                        editKey="how-many"
                        heading={
                            <>
                                How many <>{many}</>?
                            </>
                        }
                    >
                        <Choices
                            label="How many"
                            options={PAIR_SIZES.map((size) => ({ key: String(size), label: String(size) }))}
                            selected={String(n)}
                            onSelect={(key) => update({ n: Number(key) })}
                        />
                    </Field>
                    <Field
                        editKey="draw-a-relationship"
                        heading="Draw a relationship"
                        hint="Pick two points to draw a line."
                    >
                        {plot({ line, onDraw: (next) => update(next) }, 'scattered around a drawn line')}
                    </Field>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <SpreadSelect yAxis={yAxis} value={state.scatter} onChange={(scatter) => update({ scatter })} />
                        <button type="button" className="btn" onClick={drawAgain}>
                            Draw again
                        </button>
                    </div>
                    <Field editKey="your-data" heading="Your data">
                        <DataFrame
                            caption={`${n} ${many}, each with a ${xAxis.measure} and a ${yAxis.measure}`}
                            rows={pairs}
                            columns={[idColumn, ...valueColumns]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Find both centers',
            title: 'Find both centers',
            slots: { subject: one, xMeasure: xAxis.measure, yMeasure: yAxis.measure },
            figure: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:items-start">
                    <Field editKey="both-means" heading="Both means" hint="Select any point to read its coordinates.">
                        {plot(
                            { ...pick, means: true, guides: true },
                            `with both means and ${one} ${chosen + 1} marked`,
                        )}
                    </Field>
                    <div className="flex flex-col gap-5">
                        <Field
                            editKey="point"
                            heading={
                                <>
                                    Point <>{chosen + 1}</>
                                </>
                            }
                        >
                            <Derivation
                                lines={[
                                    `x_{${chosen + 1}} &${relation(xAxis.digits, focus.x)} ${tex(focus.x, xAxis.digits)}\\text{ ${xAxis.unit}}`,
                                    `y_{${chosen + 1}} &${relation(yAxis.digits, focus.y)} ${tex(focus.y, yAxis.digits)}\\text{ ${yAxis.unit}}`,
                                ]}
                            />
                        </Field>
                        <Field editKey="centroid" heading="Centroid">
                            <Derivation
                                lines={[
                                    `\\bar{x} &= \\frac{1}{n}\\sum_{i=1}^{n} x_i ${relation(xPlaces, mx)} ${tex(mx, xPlaces)}\\text{ ${xAxis.unit}}`,
                                    `\\bar{y} &= \\frac{1}{n}\\sum_{i=1}^{n} y_i ${relation(yPlaces, my)} ${tex(my, yPlaces)}\\text{ ${yAxis.unit}}`,
                                ]}
                            />
                        </Field>
                    </div>
                </div>
            ),
        },
        {
            label: 'Do the measures covary?',
            title: 'Do the measures covary?',
            figure: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:items-start">
                    <Field
                        editKey="deviations-from-both-means"
                        heading="Deviations from both means"
                        hint="Select any point to see its deviations."
                    >
                        {plot(
                            { ...pick, means: true, quadrants: true, arrows: true },
                            `with ${one} ${chosen + 1}'s deviations drawn as arrows`,
                        )}
                    </Field>
                    <Field
                        editKey="point-2"
                        heading={
                            <>
                                Point <>{chosen + 1}</>
                            </>
                        }
                    >
                        {atMean ? (
                            <LessonText name="covariance-point-on-mean" className="text-[15px] text-ink-2">
                                Point <>{chosen + 1}</> is at the mean for <>{atMean}</>.
                            </LessonText>
                        ) : (
                            <LessonText name="covariance-point-and-than-average" className="text-[15px] text-ink-2">
                                Point <>{chosen + 1}</> <>{xWords}</> and <>{yWords}</> than average.
                            </LessonText>
                        )}
                        <Derivation
                            lines={[
                                `x_{${chosen + 1}} - \\bar{x} &${relation(xPlaces, dx)} ${tex(dx, xPlaces)}\\text{ ${xAxis.unit}}`,
                                `y_{${chosen + 1}} - \\bar{y} &${relation(yPlaces, dy)} ${tex(dy, yPlaces)}\\text{ ${yAxis.unit}}`,
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Multiply the deviations',
            title: 'Multiply the deviations',
            figure: (
                <div className="flex flex-col gap-8">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
                        <Field
                            editKey="products-of-deviations"
                            heading="Products of deviations"
                            hint="Select any point to multiply its deviations."
                        >
                            {plot(
                                { ...pick, means: true, rectangles: true },
                                `with each ${one}'s rectangle of deviations`,
                            )}
                        </Field>
                        <Field
                            editKey="product-for-point"
                            heading={
                                <>
                                    Product for point <>{chosen + 1}</>
                                </>
                            }
                        >
                            <Derivation compact lines={productLines(xAxis, yAxis, focus, mx, my, chosen)} />
                        </Field>
                    </div>
                    <Field editKey="dataset-with-products-added" heading="Dataset with products added">
                        <DataFrame
                            caption={`Each ${one}'s deviations and their product`}
                            rows={pairs}
                            columns={[
                                idColumn,
                                ...valueColumns,
                                ...deviationColumns,
                                {
                                    name: 'product',
                                    value: (pair) => fixed((pair.x - mx) * (pair.y - my), productPlaces),
                                    align: 'right',
                                    sortBy: (pair) => (pair.x - mx) * (pair.y - my),
                                },
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Average the products',
            title: 'Average the products',
            figure: (
                <div className="flex flex-col gap-6">
                    {plot(
                        { means: true, rectangles: true, numbered: true },
                        `with each ${one}'s rectangle of deviations`,
                    )}
                    <Field editKey="full-calculation" heading="Full calculation">
                        <Derivation
                            lines={[
                                `\\textstyle\\sum_{i=1}^{${n}} (x_i - \\bar{x})(y_i - \\bar{y})`,
                                `&${relation(productPlaces, covariance * n)} ${tex(covariance * n, productPlaces)}\\text{ ${productUnit}}`,
                                `\\text{Cov}(x, y) &${relation(productPlaces, covariance * n)} \\frac{${tex(covariance * n, productPlaces)}}{${n}}`,
                                `&${relation(productPlaces, covariance)} ${tex(covariance, productPlaces)}\\text{ ${productUnit}}`,
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Covariance to correlation',
            title: 'Covariance to correlation',
            figure: (
                <div className="flex flex-col gap-6">
                    {plot(
                        { means: true, fit: true, fitLabel: `r = ${fixed(correlation, 2)}` },
                        `with a correlation of ${fixed(correlation, 2)} and the best-fit line`,
                    )}
                    <Field editKey="full-calculation-2" heading="Full calculation">
                        <Derivation
                            lines={[
                                `\\text{Cov}(x, y) &${relation(productPlaces, covariance)} ${tex(covariance, productPlaces)}\\text{ ${productUnit}}`,
                                `\\text{SD}_x &${relation(xPlaces, sdx)} ${tex(sdx, xPlaces)}\\text{ ${xAxis.unit}}`,
                                `\\text{SD}_y &${relation(yPlaces, sdy)} ${tex(sdy, yPlaces)}\\text{ ${yAxis.unit}}`,
                                `r &\\approx \\frac{${tex(covariance, productPlaces)}}{${tex(sdx, xPlaces)} \\times ${tex(sdy, yPlaces)}}`,
                                `&\\approx ${tex(correlation, 2)}`,
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Covariance & variance',
            title: 'Covariance & Variance',
            figure: (
                <div className="flex flex-col gap-6">
                    <PairPlot
                        xAxis={xAxis}
                        yAxis={xAxis}
                        pairs={pairs.map((pair) => ({ x: pair.x, y: pair.x }))}
                        means
                        rectangles
                        square
                        description={`${n} ${many} plotted by ${xAxis.measure} against itself, with each pair of deviations forming a square.`}
                    />
                    <Field editKey="full-calculation-3" heading="Full calculation">
                        <Derivation
                            lines={[
                                `\\text{Cov}(x, x) &= \\frac{1}{${n}} \\sum_{i=1}^{${n}} (x_i - \\bar{x})^2`,
                                `&${relation(xPlaces + 1, sdx ** 2)} ${tex(sdx ** 2, xPlaces + 1)}\\text{ ${xAxis.unit}}^2`,
                                `\\text{SD}_x &${relation(xPlaces + 1, sdx ** 2)} \\sqrt{${tex(sdx ** 2, xPlaces + 1)}} \\approx ${tex(sdx, xPlaces)}\\text{ ${xAxis.unit}}`,
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
    ];

    return (
        <Walkthrough
            steps={steps}
            current={state.step}
            onChange={(step) => update({ step })}
            bar={
                state.step > 0 ? (
                    <PairStrip
                        state={state}
                        update={update}
                        xAxis={xAxis}
                        yAxis={yAxis}
                        pairs={pairs}
                        drawAgain={drawAgain}
                        onEdit={() => update({ step: 0 })}
                    />
                ) : undefined
            }
        />
    );
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

// A verb phrase placing a critter above or below average on a measure, with
// an optional amount: "is heavier", "is 0.3 kg lighter", "sleeps 1.5 hours more".
function compared(measure: string, more: boolean, amount = ''): string {
    if (measure === 'sleep') return `sleeps ${amount ? `${amount} ` : ''}${more ? 'more' : 'less'}`;
    const words: Record<string, [string, string]> = {
        height: ['taller', 'shorter'],
        length: ['longer', 'shorter'],
        weight: ['heavier', 'lighter'],
        speed: ['faster', 'slower'],
        'shell width': ['wider', 'narrower'],
        age: ['older', 'younger'],
    };
    const [up, down] = words[measure] ?? ['higher', 'lower'];

    return `is ${amount ? `${amount} ` : ''}${more ? up : down}`;
}

// A number for TeX: hyphen-minus is typeset as a minus sign there.
function tex(value: number, places: number): string {
    const text = value.toFixed(places);

    return Number(text) === 0 ? text.replace('-', '') : text;
}

// One critter's two deviations and their product.
function productLines(xAxis: Critter, yAxis: Critter, pair: Pair, mx: number, my: number, index: number): string[] {
    const i = index + 1;
    const dx = deviation(pair.x, mx);
    const dy = deviation(pair.y, my);
    const xPlaces = xAxis.digits + 1;
    const yPlaces = yAxis.digits + 1;
    const eq = relation(xPlaces, dx) === '=' ? relation(yPlaces, dy) : '\\approx';
    const paren = (value: string) => `(${value})`;

    return [
        `x_{${i}} - \\bar{x} &${relation(xPlaces, dx)} ${tex(dx, xPlaces)}\\text{ ${xAxis.unit}}`,
        `y_{${i}} - \\bar{y} &${relation(yPlaces, dy)} ${tex(dy, yPlaces)}\\text{ ${yAxis.unit}}`,
        `(x_{${i}} - \\bar{x})(y_{${i}} - \\bar{y}) &${eq} ${paren(tex(dx, xPlaces))}${paren(tex(dy, yPlaces))}`,
        `&${eq === '=' ? relation(Math.max(xPlaces, yPlaces), dx * dy) : eq} ${tex(dx * dy, Math.max(xPlaces, yPlaces))}\\text{ ${xAxis.unit}·${yAxis.unit}}`,
    ];
}

interface StripProps {
    state: CovarianceState;
    update: (change: Partial<CovarianceState>) => void;
    xAxis: Critter;
    yAxis: Critter;
    pairs: Pair[];
    drawAgain: () => void;
    onEdit: () => void;
}

// Later steps keep a small plot to draw on and controls for subject, size and scatter.
function PairStrip({ state, update, xAxis, yAxis, pairs, drawAgain, onEdit }: StripProps) {
    return (
        <DataStrip>
            <div className="max-sm:hidden">
                <PairPlot
                    xAxis={xAxis}
                    yAxis={yAxis}
                    pairs={pairs}
                    line={{ left: state.left, right: state.right }}
                    onDraw={(next) => update(next)}
                    compact
                    description={`${pairs.length} ${xAxis.many} plotted by ${xAxis.measure} and ${yAxis.measure}. Pick two points to draw a new line.`}
                />
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <CritterIcon id={state.critter} size={28} />
                <Select
                    className="max-sm:hidden"
                    label="Subject"
                    value={state.critter}
                    options={SUBJECTS.map((option) => ({ value: option.id, label: capitalize(option.many) }))}
                    onChange={(value) => update({ critter: value as CritterId })}
                />
                <Select
                    label="How many"
                    mono
                    value={String(state.n)}
                    options={PAIR_SIZES.map((size) => ({ value: String(size), label: `n = ${size}` }))}
                    onChange={(value) => update({ n: Number(value) })}
                />
                <SpreadSelect yAxis={yAxis} value={state.scatter} onChange={(scatter) => update({ scatter })} />
                <div className="ml-auto flex shrink-0 gap-2">
                    <button type="button" className="btn btn-sm" onClick={drawAgain}>
                        Draw again
                    </button>
                    <button type="button" className="btn btn-sm" onClick={onEdit}>
                        Edit data
                    </button>
                </div>
            </div>
        </DataStrip>
    );
}

interface SpreadSelectProps {
    yAxis: Critter;
    value: number;
    onChange: (value: number) => void;
}

// The spread around the drawn line, as a standard deviation in the vertical
// measure's units. Each press of − or + moves it by 5% of the vertical range.
function SpreadSelect({ yAxis, value, onChange }: SpreadSelectProps) {
    const range = yAxis.domain[1] - yAxis.domain[0];
    const step = 0.05;
    const nudge = (direction: 1 | -1) =>
        onChange(Math.min(SCATTER.max, Math.max(SCATTER.min, Math.round(value / step + direction) * step)));
    const shown = `${fixed(value * range, yAxis.digits + 1)} ${yAxis.unit}`;

    return (
        <Stepper
            label=""
            value={`SD = ${shown}`}
            onDecrease={() => nudge(-1)}
            onIncrease={() => nudge(1)}
            canDecrease={value > SCATTER.min}
            canIncrease={value < SCATTER.max}
            decreaseLabel="Less spread around the line"
            increaseLabel="More spread around the line"
        />
    );
}
