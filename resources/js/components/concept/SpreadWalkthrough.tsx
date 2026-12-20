import { useState } from 'react';
import { unitName } from '@/lib/units';

import { Choices } from '@/components/controls/Choices';
import { Field } from '@/components/controls/Field';
import { Derivation, relation } from '@/components/math/Derivation';
import { CenterMarker } from '@/components/viz/CenterMarker';
import { CritterIcon } from '@/components/viz/Critters';
import { CritterLine } from '@/components/viz/CritterLine';
import { type Column, DataFrame, columnName } from '@/components/viz/DataFrame';
import { DeviationChart, squareUnit } from '@/components/viz/DeviationChart';
import { ShapePad } from '@/components/viz/ShapePad';
import { type Critter, type CritterId, SIZES, SUBJECTS, type SpreadState, critterOf, fixed, mean } from '@/lib/spread';

import { LessonText } from './LessonText';
import { SpreadDataStrip } from './SpreadDataStrip';
import { useSpreadData } from './useSpreadData';
import { type Step, Walkthrough } from './Walkthrough';

interface Props {
    state: SpreadState;
    update: (change: Partial<SpreadState>) => void;
}

// What a standard deviation is, built up from a small data set the reader makes.
export function SpreadWalkthrough({ state, update }: Props) {
    const data = useSpreadData(state, update);
    const { critter, subject, shape, values, n, uniform, normal, name } = data;
    const center = mean(values);
    // A mean gets one more decimal place than the values it averages.
    const places = critter.digits + 1;
    // The critter whose deviation is worked out on the deviations step.
    const [selected, setSelected] = useState(0);
    const chosen = Math.min(selected, n - 1);
    // Whether the deviations chart lists critters from smallest to largest.
    const [sortRows, setSortRows] = useState(false);
    // The variance and standard deviation, dividing by n.
    const variance = values.reduce((sum, x) => sum + (x - center) ** 2, 0) / n;
    const sd = Math.sqrt(variance);
    const lineDescription = `${n} ${name} on a number line of ${critter.measure} in ${unitName(critter.unit)}`;

    const maker = (
        <div className="flex flex-col gap-5">
            <Field editKey="pick-a-subject" heading="Pick a subject">
                <Choices
                    label="Subject"
                    options={SUBJECTS.map((option) => ({
                        key: option.id,
                        label: capitalize(option.many),
                        icon: <CritterIcon id={option.id} size={24} />,
                    }))}
                    selected={critter.id}
                    onSelect={(key) => data.choose(critterOf(key as CritterId, critter.measureId))}
                />
            </Field>
            <Field editKey="pick-a-unit" heading="Pick a unit">
                <Choices
                    label="Unit"
                    options={subject.measures.map((option) => ({
                        key: option.id,
                        label: `${capitalize(option.measure)} (${option.unit})`,
                    }))}
                    selected={critter.measureId}
                    onSelect={(key) => data.choose(critterOf(critter.id, key))}
                />
            </Field>
            <Field
                editKey="how-many"
                heading={
                    <>
                        How many <>{critter.many}</>?
                    </>
                }
            >
                <Choices
                    label="How many"
                    options={SIZES.map((size) => ({ key: String(size), label: String(size) }))}
                    selected={String(n)}
                    onSelect={(key) => data.resize(Number(key))}
                />
            </Field>
            <Field
                editKey="draw-a-distribution"
                heading="Draw a distribution"
                hint={
                    <>
                        Press and drag in the box to draw its shape. Drag any <>{critter.one}</> to move it.
                    </>
                }
            >
                <div className="flex flex-col">
                    <ShapePad
                        axis={critter}
                        shape={shape}
                        onChange={data.reshape}
                        note={uniform ? 'Uniform distribution' : undefined}
                    />
                    <CritterLine
                        critter={critter}
                        values={values}
                        onMove={data.move}
                        description={`${lineDescription}. Each can be moved with the arrow keys.`}
                    />
                </div>
            </Field>
            <div className="flex flex-wrap items-center justify-center gap-3">
                <button type="button" className="btn" onClick={data.drawAtRandom}>
                    Draw at random
                </button>
                <button type="button" className="btn" onClick={data.spaceEvenly} disabled={uniform}>
                    Space evenly
                </button>
                <button type="button" className="btn" onClick={data.normalify} disabled={normal}>
                    Normalify
                </button>
            </div>
            <Field editKey="your-data" heading="Your data">
                <DataFrame
                    caption={`${n} ${name} by ${critter.measure} in ${unitName(critter.unit)}`}
                    rows={values}
                    columns={[
                        {
                            name: columnName(critter.one, 'id'),
                            value: (_, i) => i + 1,
                            muted: true,
                            sortBy: (_, i) => i,
                        },
                        {
                            name: columnName(critter.measure, critter.unit),
                            value: (value) => fixed(value, critter.digits),
                            align: 'right',
                            sortBy: (value) => value,
                        },
                    ]}
                />
            </Field>
        </div>
    );

    // The rows chart shared by the deviations and squared deviations steps,
    // with its sort button.
    const rowsChart = (squared: boolean, band?: { spread: number; label: string }) => (
        <Field
            heading={
                band ? (
                    <LessonText as="span" name="heading-sd-band">
                        One standard deviation on either side of the mean
                    </LessonText>
                ) : squared ? (
                    <LessonText as="span" name="heading-squared-deviations">
                        Squared deviations
                    </LessonText>
                ) : (
                    <LessonText as="span" name="heading-deviations">
                        Deviations from the mean
                    </LessonText>
                )
            }
            hint={
                band ? undefined : squared ? (
                    <LessonText as="span" name="hint-squared-deviations">
                        Select any point to square its deviation.
                    </LessonText>
                ) : (
                    <LessonText as="span" name="hint-deviations">
                        Select any point to calculate its deviation.
                    </LessonText>
                )
            }
        >
            <DeviationChart
                sorted={sortRows}
                squared={squared}
                band={band}
                critter={critter}
                values={values}
                mean={center}
                places={places}
                selected={chosen}
                onSelect={setSelected}
            />
            <button
                type="button"
                className="btn btn-sm self-center"
                aria-pressed={sortRows}
                onClick={() => setSortRows((current) => !current)}
            >
                {sortRows ? 'Original order' : squared ? 'Sort by size' : `Sort by ${critter.measure}`}
            </button>
        </Field>
    );

    const deviationColumns: Column<number>[] = [
        { name: columnName(critter.one, 'id'), value: (_, i) => i + 1, muted: true, sortBy: (_, i) => i },
        {
            name: columnName(critter.measure, critter.unit),
            value: (value) => fixed(value, critter.digits),
            align: 'right',
            sortBy: (value) => value,
        },
        {
            name: 'deviation',
            value: (value) => fixed(value - center, places),
            align: 'right',
            sortBy: (value) => value - center,
        },
    ];

    const steps: Step[] = [
        {
            label: 'Make some data',
            title: 'Let’s make some data',
            figure: maker,
        },
        {
            label: 'Find the center',
            title: 'Find the center',
            figure: (
                <div className="flex flex-col gap-5">
                    <CritterLine
                        critter={critter}
                        values={values}
                        onMove={data.move}
                        headroom={22}
                        over={(scale) => (
                            <CenterMarker
                                scale={scale}
                                value={center}
                                label={`mean = ${fixed(center, places)} ${critter.unit}`}
                            />
                        )}
                        description={`${lineDescription}. Their mean of ${fixed(center, places)} ${critter.unit} is marked. Each can be moved with the arrow keys.`}
                    />
                    <Derivation lines={meanLines(critter, values, places)} />
                </div>
            ),
        },
        {
            label: 'Calculate deviations',
            title: 'Calculate deviations',
            figure: (
                <div className="flex flex-col gap-8">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:items-start">
                        {rowsChart(false)}
                        <Field
                            editKey="deviation-of-point"
                            heading={
                                <>
                                    Deviation of point <>{chosen + 1}</>
                                </>
                            }
                        >
                            <Derivation lines={deviationLines(critter, values, center, chosen, places)} />
                        </Field>
                    </div>
                    <Field editKey="every-deviation" heading="Every deviation">
                        <DataFrame
                            caption={`Each ${critter.one}'s ${critter.measure} and its deviation from the mean`}
                            rows={values}
                            columns={deviationColumns}
                        />
                    </Field>
                    <Field editKey="deviations-sum-to-0" heading="Deviations sum to 0">
                        <Derivation lines={deviationSumLines(values, center, places)} />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Square the deviations',
            title: 'Square the deviations',
            slots: { italicI: <em className="pr-[0.06em]">i</em> },
            figure: (
                <div className="flex flex-col gap-8">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] lg:items-start">
                        {rowsChart(true)}
                        <Field
                            editKey="squared-deviation-of-point"
                            heading={
                                <>
                                    Squared deviation of point <>{chosen + 1}</>
                                </>
                            }
                        >
                            <Derivation lines={squareLines(critter, values, center, chosen, places)} />
                        </Field>
                    </div>
                    <Field editKey="sum-of-squares" heading="Sum of squares">
                        <Derivation lines={sumOfSquaresLines(critter, values, center, places)} />
                    </Field>
                    <Field
                        editKey="dataset-with-squared-deviations-added"
                        heading="Dataset with squared deviations added"
                    >
                        <DataFrame
                            caption={`Each ${critter.one}'s ${critter.measure}, its deviation, and its squared deviation`}
                            rows={values}
                            columns={[
                                ...deviationColumns,
                                {
                                    name: 'squared_deviation',
                                    value: (value) => fixed((value - center) ** 2, places),
                                    align: 'right',
                                    sortBy: (value) => (value - center) ** 2,
                                },
                            ]}
                        />
                    </Field>
                </div>
            ),
        },
        {
            label: 'Standardize',
            title: 'Standardize',
            slots: { squaredUnit: squareUnit(critter.unit), df: <em>df</em> },
            figure: (
                <div className="flex flex-col gap-8">
                    {rowsChart(false, { spread: sd, label: `1 SD = ${fixed(sd, places)} ${critter.unit}` })}
                    <Field editKey="full-calculation" heading="Full calculation">
                        <Derivation lines={standardLines(critter, values, center, places)} />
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
            bar={state.step > 0 ? <SpreadDataStrip data={data} onEdit={() => update({ step: 0 })} /> : undefined}
        />
    );
}

// The mean worked out: the formula, the values added up, the sum, and the result.
function meanLines(critter: Critter, values: number[], places: number): string[] {
    const n = values.length;
    const shown = (value: number) => value.toFixed(critter.digits);
    // Up to five values are written out; longer sets show the first two and the last.
    const terms =
        n <= 5
            ? values.map(shown).join(' + ')
            : `${values.slice(0, 2).map(shown).join(' + ')} + \\cdots + ${shown(values[n - 1])}`;
    const sum = values.reduce((total, value) => total + value, 0);
    const unit = `\\text{ ${critter.unit}}`;

    const eq = relation(critter.digits, ...values, sum);

    if (n === 1) return [`\\bar{x} &= \\frac{x_1}{1} ${eq} ${shown(values[0])}${unit}`];

    return [
        `\\bar{x} &= \\frac{x_1 + x_2 + \\cdots + x_n}{n}`,
        `&${eq} \\frac{${terms}}{${n}}`,
        `&${eq} \\frac{${sum.toFixed(critter.digits)}}{${n}}`,
        `&${eq === '=' ? relation(places, sum / n) : eq} ${(sum / n).toFixed(places)}${unit}`,
    ];
}

// A number for TeX: hyphen-minus is typeset as a minus sign there.
const texNumber = (value: number, places: number) => {
    const text = value.toFixed(places);

    return Number(text) === 0 ? text.replace('-', '') : text;
};

// The mean, then one critter's deviation from it worked out.
function deviationLines(critter: Critter, values: number[], center: number, index: number, places: number): string[] {
    const i = index + 1;
    const value = values[index];
    const unit = `\\text{ ${critter.unit}}`;

    const eq = relation(critter.digits, value) === '=' ? relation(places, center) : '\\approx';

    return [
        `\\bar{x} &${relation(places, center)} ${texNumber(center, places)}${unit}`,
        `d_{${i}} &= x_{${i}} - \\bar{x}`,
        `&${eq} ${texNumber(value, critter.digits)} - ${texNumber(center, places)}`,
        `&${eq} ${texNumber(value - center, places)}${unit}`,
    ];
}

// Every deviation added up, which always comes to zero.
function deviationSumLines(values: number[], center: number, places: number): string[] {
    const n = values.length;
    const term = (d: number) => (d < 0 ? `(${texNumber(d, places)})` : texNumber(d, places));
    const deviations = values.map((x) => x - center);
    // Up to ten deviations are written out; longer sets show the first five and the last five.
    const terms =
        n <= 10
            ? deviations.map(term).join(' + ')
            : `${deviations.slice(0, 5).map(term).join(' + ')} + \\cdots + ${deviations.slice(-5).map(term).join(' + ')}`;

    // Five terms to a line, so the sum fits beside the chart's width.
    const parts = terms.split(' + ');
    const lines = Array.from({ length: Math.ceil(parts.length / 5) }, (_, k) =>
        parts.slice(k * 5, k * 5 + 5).join(' + '),
    );

    const eq = relation(places, ...deviations);

    return [
        `\\textstyle\\sum_{i=1}^{${n}} d_i &${eq} ${lines[0]}`,
        ...lines.slice(1).map((line) => `&\\quad + ${line}`),
        `&${eq} 0`,
    ];
}

// A unit squared, for TeX: "\\text{ kg}^2", "\\text{ (cm/min)}^2".
const texSquareUnit = (unit: string) => (/[/ ]/.test(unit) ? `\\text{ (${unit})}^2` : `\\text{ ${unit}}^2`);

// One critter's deviation, then its square.
function squareLines(critter: Critter, values: number[], center: number, index: number, places: number): string[] {
    const i = index + 1;
    const d = values[index] - center;
    const shown = texNumber(d, places);

    const eq = relation(critter.digits, values[index]) === '=' ? relation(places, center) : '\\approx';

    return [
        `d_{${i}} &${eq} ${texNumber(values[index], critter.digits)} - ${texNumber(center, places)}`,
        `&${eq} ${shown}\\text{ ${critter.unit}}`,
        `d_{${i}}^2 &${relation(places, d)} (${shown})^2`,
        `&${relation(places, d, d ** 2)} ${texNumber(d ** 2, places)}${texSquareUnit(critter.unit)}`,
    ];
}

// Every squared deviation added up: the sum of squares.
function sumOfSquaresLines(critter: Critter, values: number[], center: number, places: number): string[] {
    const n = values.length;
    const squared = values.map((x) => (x - center) ** 2);
    const squares = squared.map((x) => texNumber(x, places));
    const terms = n <= 10 ? squares : [...squares.slice(0, 5), '\\cdots', ...squares.slice(-5)];
    const lines = Array.from({ length: Math.ceil(terms.length / 5) }, (_, k) =>
        terms.slice(k * 5, k * 5 + 5).join(' + '),
    );
    const total = squared.reduce((sum, x) => sum + x, 0);
    const eq = relation(places, total, ...squared);

    return [
        `\\textstyle\\sum_{i=1}^{${n}} d_i^2 &${eq} ${lines[0]}`,
        ...lines.slice(1).map((line) => `&\\quad + ${line}`),
        `&${eq} ${texNumber(total, places)}${texSquareUnit(critter.unit)}`,
    ];
}

// The sum of squares, divided by n for the variance, then its square root.
function standardLines(critter: Critter, values: number[], center: number, places: number): string[] {
    const n = values.length;
    const ss = values.reduce((sum, x) => sum + (x - center) ** 2, 0);
    const variance = ss / n;
    const squared = texSquareUnit(critter.unit);
    const unit = `\\text{ ${critter.unit}}`;

    const ssEq = relation(places, ss);
    const varianceEq = relation(places + 1, variance);

    return [
        `\\text{SS} &${ssEq} ${texNumber(ss, places)}${squared}`,
        `\\text{Variance} &= \\frac{\\text{SS}}{n}`,
        `&${ssEq} \\frac{${texNumber(ss, places)}}{${n}} ${ssEq === '=' ? varianceEq : ssEq} ${texNumber(variance, places + 1)}${squared}`,
        `\\text{SD} &= \\sqrt{\\text{Variance}}`,
        `&${varianceEq} \\sqrt{${texNumber(variance, places + 1)}} \\approx ${texNumber(Math.sqrt(variance), places)}${unit}`,
    ];
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
