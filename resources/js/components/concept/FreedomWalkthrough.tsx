import { Choices } from '@/components/controls/Choices';
import { ModeCards } from '@/components/controls/ModeCards';
import { Field } from '@/components/controls/Field';
import { Select } from '@/components/controls/Select';
import { Stepper } from '@/components/controls/Stepper';
import { Derivation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';
import { DraggableCenter } from '@/components/viz/CenterMarker';
import { CritterLine } from '@/components/viz/CritterLine';
import { type ReactNode, useState } from 'react';

import { DataFrame, columnName } from '@/components/viz/DataFrame';
import { DeviationChart } from '@/components/viz/DeviationChart';
import { PairPlot } from '@/components/viz/PairPlot';
import { axesOf } from '@/lib/covariance';
import {
    FREEDOM_SIZES,
    type FreedomState,
    SAMPLE_OF,
    drawPairs,
    drawSample,
    drawValues,
    fitLine,
    lockedPair,
    measureOf,
    moveFree,
    moveOnLine,
    setMean,
} from '@/lib/freedom';
import { type Critter, type CritterId, SUBJECTS, fixed, mean, snap } from '@/lib/spread';

import { LessonText } from './LessonText';
import { VarianceExample, VarianceMath } from './VarianceExample';
import { VarianceExperiment } from './VarianceExperiment';
import { type Step, Walkthrough } from './Walkthrough';

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

// What degrees of freedom are, starting from a mean that pins one value down.
export function FreedomWalkthrough({ state, update }: Props) {
    const critter = measureOf(state.critter);
    const { values, n, locked } = state;
    const places = meanPlaces(critter, n);
    const k = locked + 1;

    const redraw = (change: Partial<FreedomState>) => {
        const next = { ...state, ...change };
        update({
            ...change,
            values: drawValues(measureOf(next.critter), next.n, next.seed),
            across: drawPairs(next.critter, next.n, next.seed).map((pair) => pair.x),
            heights: drawPairs(next.critter, next.n, next.seed).map((pair) => pair.y),
            sample: drawSample(measureOf(next.critter), next.sampleSeed),
        });
    };

    const { meanFixed } = state;
    const lockPoint = (index: number) => update({ locked: index });

    // The pairs on the line step, as dragged.
    const [xAxis, yAxis] = axesOf(state.critter);
    const { lineFixed } = state;
    const pairs = state.heights.map((y, i) => ({ x: state.across[i], y }));
    const movePair = (index: number, point: { x: number; y: number }) => {
        const next = lineFixed
            ? moveOnLine(state.critter, pairs, index, point.y)
            : pairs.map((pair, i) => (i === index ? point : pair));
        update({ across: next.map((pair) => pair.x), heights: next.map((pair) => pair.y) });
    };
    const pinned = lockedPair(pairs);
    const line = fitLine(pairs);

    // The sample of ten on the sample standard deviation step, its mean, and the
    // point whose deviation is worked out from the others.
    const { sample, sampleLocked, sampleMeanFixed } = state;
    const sampleMean = mean(sample);
    const samplePlaces = meanPlaces(critter, SAMPLE_OF);

    const controls = (
        <div className="flex flex-wrap items-center justify-center gap-3">
            <Select
                label="Subject"
                value={state.critter}
                options={SUBJECTS.map((subject) => ({
                    value: subject.id,
                    label: capitalize(subject.many),
                }))}
                onChange={(id) => redraw({ critter: id as CritterId })}
            />
            <Select
                label="How many"
                value={String(n)}
                options={FREEDOM_SIZES.map((size) => ({
                    value: String(size),
                    label: `${size} ${critter.many}`,
                }))}
                onChange={(size) => redraw({ n: Number(size), locked: Number(size) - 1 })}
            />
            <button type="button" className="btn btn-sm" onClick={() => redraw({ seed: state.seed + 1 })}>
                Draw again
            </button>
        </div>
    );

    const ss = sample.reduce((sum, value) => sum + (value - sampleMean) ** 2, 0);
    const sampleControls = (
        <div className="flex flex-wrap items-center gap-3">
            <Select
                label="Subject"
                value={state.critter}
                options={SUBJECTS.map((subject) => ({
                    value: subject.id,
                    label: capitalize(subject.many),
                }))}
                onChange={(id) => redraw({ critter: id as CritterId })}
            />
            <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                    update({
                        sampleSeed: state.sampleSeed + 1,
                        sample: drawSample(critter, state.sampleSeed + 1),
                    });
                }}
            >
                Draw a new sample
            </button>
        </div>
    );
    const sampleLine = (deviations: boolean) => (
        <FreeValues
            critter={critter}
            values={sample}
            locked={sampleLocked}
            meanFixed={sampleMeanFixed}
            onChange={({ values: next, locked: lock, meanFixed: fixes }) =>
                update({
                    ...(next && { sample: next }),
                    ...(lock !== undefined && { sampleLocked: lock }),
                    ...(fixes !== undefined && { sampleMeanFixed: fixes }),
                })
            }
            deviations={deviations}
        />
    );

    const steps: Step[] = [
        {
            label: 'The concept',
            level: 'Beginner',
            title: 'The concept behind degrees of freedom',
            slots: { n, free: n - 1, one: critter.one, many: critter.many },
            body: (
                <>
                    <LessonText name="freedom-suppose-we-have-three-numbers">
                        Suppose we have three numbers and their mean, but one number is missing:
                    </LessonText>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`x = [1, 2, ?], \quad \bar{x} = 2`}
                    </Tex>
                    <LessonText name="freedom-the-mean-determines-the-missing">
                        The mean determines the missing number:
                    </LessonText>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} \frac{1 + 2 + x_3}{3} &= 2 \\[6pt] 1 + 2 + x_3 &= 6 \\[6pt] x_3 &= 3 \end{aligned}`}
                    </Tex>
                    <LessonText name="freedom-any-one-of-the-three">
                        Any one of the three numbers can be the unknown:
                    </LessonText>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} x &= [1, ?, 3], \quad \bar{x} = 2 \\[6pt] x_2 &= 6 - 1 - 3 = 2 \end{aligned}`}
                    </Tex>
                    <LessonText name="freedom-the-mean-can-be-the">The mean can be the unknown instead:</LessonText>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} x &= [1, 2, 3], \quad \bar{x} = {?} \\[6pt] \bar{x} &= \frac{1 + 2 + 3}{3} = 2 \end{aligned}`}
                    </Tex>
                    <LessonText name="freedom-these-are-restatements-of-the">
                        These are restatements of the same basic problem. In each formulation, there are four quantities
                        (three values and their mean), tied together by one equation. As long as there is only one
                        unknown, we can solve for it.
                    </LessonText>
                    <LessonText name="freedom-so-once-we-know-the">
                        So once we know the mean, two of the three values are free to vary, but the third is not.
                        Another way of putting this is that the data have two degrees of freedom: <Tex>n - 1</Tex>.
                    </LessonText>
                    <LessonText name="freedom-are-the-number-of-values">
                        <strong>Degrees of freedom</strong> are the number of values in a calculation that are free to
                        vary.
                    </LessonText>
                </>
            ),
            figure: (
                <div className="flex flex-col gap-8">
                    <Field editKey="explore-degrees-of-freedom" heading="Explore degrees of freedom">
                        <FreeValues
                            critter={critter}
                            values={values}
                            locked={locked}
                            meanFixed={meanFixed}
                            onChange={(change) => update(change)}
                        >
                            {controls}
                        </FreeValues>
                    </Field>
                    {meanFixed && (
                        <>
                            <Field editKey="locked-point" heading="Locked point">
                                {n <= 10 ? (
                                    <Choices
                                        label="Locked point"
                                        options={values.map((_, i) => ({ key: String(i), label: String(i + 1) }))}
                                        selected={String(locked)}
                                        onSelect={(key) => lockPoint(Number(key))}
                                    />
                                ) : (
                                    <Select
                                        label="Locked point"
                                        mono
                                        className="self-start"
                                        value={String(locked)}
                                        options={values.map((_, i) => ({
                                            value: String(i),
                                            label: `Point ${i + 1}`,
                                        }))}
                                        onChange={(key) => lockPoint(Number(key))}
                                    />
                                )}
                            </Field>
                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
                                <Field
                                    editKey="point-forced-by-the-mean"
                                    heading={
                                        <>
                                            Point <>{k}</>, forced by the mean
                                        </>
                                    }
                                >
                                    <Derivation lines={forcedLines(critter, values, locked, places)} />
                                </Field>
                                <Field
                                    editKey="deviation-of-point"
                                    heading={
                                        <>
                                            Deviation of point <>{k}</>
                                        </>
                                    }
                                >
                                    <Derivation lines={forcedDeviationLines(critter, values, locked, places)} />
                                </Field>
                            </div>
                        </>
                    )}
                </div>
            ),
        },
        {
            label: 'The sample mean',
            level: 'Beginner',
            blockKey: 'sample-mean',
            title: 'Estimating the population mean',
            body: (
                <>
                    <LessonText name="freedom-we-often-don-t-know">
                        We often don’t know the population mean. We estimate it with the mean of a random sample.
                    </LessonText>
                    {sampleControls}
                    <LessonText name="freedom-we-draw-a-random-sample">
                        We draw a random sample of <>{SAMPLE_OF}</> observations from a simulated population.
                    </LessonText>
                    <DataFrame
                        caption={`A random sample of ${SAMPLE_OF} ${critter.many} by ${critter.measure} in ${critter.unit}`}
                        rows={sample}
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
                    <LessonText name="freedom-we-calculate-a-mean-of">
                        We calculate a mean of <>{fixed(sampleMean, samplePlaces)}</> <>{critter.unit}</>.
                    </LessonText>
                    <Derivation lines={meanSolveLines(critter, sample, samplePlaces)} />
                    <LessonText name="freedom-all-ten-observations-can-vary">
                        All ten observations can vary when we draw the sample. Once we hold the sample mean constant, we
                        also hold the sum constant. If we know nine observations, we can calculate the tenth.
                    </LessonText>
                </>
            ),
            figure: (
                <div className="flex flex-col gap-5">
                    {sampleLine(false)}
                    {sampleMeanFixed && (
                        <Field
                            editKey="value-of-point-at-the-fixed-mean"
                            heading={
                                <>
                                    Value of point <>{sampleLocked + 1}</> at the fixed mean
                                </>
                            }
                        >
                            <Derivation lines={forcedLines(critter, sample, sampleLocked, samplePlaces)} />
                        </Field>
                    )}
                </div>
            ),
        },
        {
            label: 'DF & sample SD',
            level: 'Beginner',
            title: 'Degrees of freedom and the sample standard deviation',
            sources: ['barcikowskiBrooks2025'],
            body: (
                <>
                    {sampleControls}
                    <LessonText name="freedom-the-sample-mean-is">
                        The sample mean is <>{fixed(sampleMean, samplePlaces)}</> <>{critter.unit}</>.
                    </LessonText>
                    <LessonText name="freedom-to-calculate-the-standard-deviation">
                        To calculate the standard deviation, we first subtract the sample mean from each observation.
                        Each difference is a deviation.
                    </LessonText>
                    <DataFrame
                        caption={`Each ${critter.one}'s ${critter.measure} and its deviation from the sample mean`}
                        rows={sample}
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
                            {
                                name: 'deviation',
                                value: (value) => fixed(value - sampleMean, samplePlaces),
                                align: 'right',
                                sortBy: (value) => value - sampleMean,
                            },
                        ]}
                    />
                    <LessonText name="freedom-but-wait-when-calculating-the">
                        But wait: when calculating the deviations in each row, we used the sample mean. This means that
                        not all of our deviations are free to vary, just like we showed in{' '}
                        <button
                            type="button"
                            className="font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
                            onClick={() => update({ step: 0 })}
                        >
                            the first step
                        </button>
                        .
                    </LessonText>
                    <Field editKey="deviations-from-the-sample-mean" heading="Deviations from the sample mean">
                        {sampleLine(true)}
                    </Field>
                </>
            ),
            figure: (
                <div className="flex max-w-2xl flex-col gap-4 leading-relaxed text-ink-2">
                    <Field editKey="implications-of-the-above" heading="Implications of the above">
                        <LessonText name="freedom-we-started-with-ten-observations">
                            We started with ten observations, each of which was free to vary. We then used those
                            observations to estimate the population mean.
                        </LessonText>
                        <LessonText name="freedom-the-deviations-from-the-sample">
                            The deviations from the sample mean must sum to zero. Consequently, only nine of our ten
                            deviations are free to vary. We lost one degree of freedom by estimating the population
                            mean.
                        </LessonText>
                        <LessonText name="freedom-this-is-why-when-calculating">
                            This is why, when calculating the sample variance, we divide the sum of squared deviations
                            by <Tex>n - 1</Tex>.
                        </LessonText>
                        <Derivation
                            lines={[
                                String.raw`\text{SS} &= \sum_{i=1}^{10}(x_i - \bar{x})^2 = ${texNumber(ss, samplePlaces * 2)}`,
                                String.raw`s^2 &= \frac{\text{SS}}{9} \approx ${texNumber(ss / 9, 3)}`,
                                String.raw`s &= \sqrt{s^2} \approx ${texNumber(Math.sqrt(ss / 9), 3)}\text{ ${critter.unit}}`,
                            ]}
                        />
                        <LessonText name="freedom-if-we-divide-by-ten">
                            If we divide by ten instead of nine, we underestimate the population variance on average. In
                            the next step, we’ll see why this bias occurs.
                        </LessonText>
                    </Field>
                </div>
            ),
        },
        {
            label: 'Variance bias',
            level: 'Intermediate',
            blockKey: 'variance-bias',
            title: 'Bias in the sample variance',
            body: <VarianceExample state={state} update={update} />,
            figure: (
                <>
                    <VarianceExperiment state={state} update={update} />
                    <VarianceMath state={state} />
                </>
            ),
        },
        {
            label: 'Estimation & DF',
            level: 'Beginner',
            blockKey: 'step-2',
            title: 'Estimation of parameters and degrees of freedom',
            slots: { n, df: n - 2 },
            body: (
                <>
                    <LessonText name="freedom-estimating-the-mean-leaves-degrees">
                        Estimating the mean leaves <Tex>n - 1</Tex> degrees of freedom for the deviations.
                    </LessonText>
                    <LessonText name="freedom-now-consider-if-we-use">
                        Now, consider if we use this data to estimate a simple least squares regression, such as below:
                    </LessonText>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\text{${yAxis.measure}}_i = \beta_0 + \beta_1 \, \text{${xAxis.measure}}_i + \varepsilon_i`}
                    </Tex>
                    <LessonText name="freedom-to-draw-a-line-of">
                        To draw a line of best fit through the points, we need an intercept and a slope. In this case,
                        once the line is fixed, two of the points are forced, and <Tex>n - 2</Tex> are free.
                    </LessonText>
                    <LessonText name="freedom-in-a-linear-regression-with">
                        In a linear regression with <Tex>n</Tex> observations and <Tex>k</Tex> independently estimable
                        parameters, the residual degrees of freedom are <Tex>{String.raw`\text{df} = n - k`}</Tex>.
                    </LessonText>
                    <table className="w-full text-[15px] tabular-nums">
                        <caption className="sr-only">Degrees of freedom left after each estimate</caption>
                        <thead>
                            <tr className="text-left text-ink-3">
                                <th scope="col" className="py-1 font-normal">
                                    Estimate
                                </th>
                                <th scope="col" className="py-1 text-right font-normal">
                                    Parameters
                                </th>
                                <th scope="col" className="py-1 text-right font-normal">
                                    df
                                </th>
                            </tr>
                        </thead>
                        <tbody className="font-mono text-ink">
                            {[
                                ['Nothing', '0', 'n'],
                                ['A mean', '1', 'n − 1'],
                                ['A line', '2', 'n − 2'],
                                ['k parameters', 'k', 'n − k'],
                            ].map(([estimate, k, df]) => (
                                <tr key={estimate} className="border-t border-rule">
                                    <th scope="row" className="py-1 text-left font-sans font-normal text-ink-2">
                                        {estimate}
                                    </th>
                                    <td className="py-1 text-right">{k}</td>
                                    <td className="py-1 text-right">{df}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            ),
            figure: (
                <div className="flex flex-col gap-8">
                    <Field editKey="explore-degrees-of-freedom-2" heading="Explore degrees of freedom">
                        <ModeCards
                            label="Fixed or free line"
                            active={lineFixed}
                            onSelect={(fixes) => update({ lineFixed: fixes })}
                            modes={[
                                {
                                    key: true,
                                    title: (
                                        <LessonText as="span" name="freedom-line-fixed-title">
                                            Line fixed: df = n − 2 = <>{n - 2}</>
                                        </LessonText>
                                    ),
                                    lines: [
                                        <LessonText as="span" name="freedom-line-fixed-line-1">
                                            Two data points are not free to vary.
                                        </LessonText>,
                                        <LessonText as="span" name="freedom-line-fixed-line-2">
                                            Drag any <>{critter.one}</> up or down except the locked ones.
                                        </LessonText>,
                                        <LessonText as="span" name="freedom-line-fixed-line-3">
                                            The locked <>{critter.many}</> move in a deterministic way, so the intercept
                                            and slope stay put.
                                        </LessonText>,
                                    ],
                                },
                                {
                                    key: false,
                                    title: (
                                        <LessonText as="span" name="freedom-line-free-title">
                                            Line free: df = n = <>{n}</>
                                        </LessonText>
                                    ),
                                    lines: [
                                        <LessonText as="span" name="freedom-line-free-line-1">
                                            All <>{n}</> data points are free to vary.
                                        </LessonText>,
                                        <LessonText as="span" name="freedom-line-free-line-2">
                                            Drag any <>{critter.one}</> in any direction, and the line is re-estimated.
                                        </LessonText>,
                                    ],
                                },
                            ]}
                        />
                        <LessonText name="freedom-click-either-box-to-switch" className="text-sm text-ink-3">
                            Click either box to switch.
                        </LessonText>
                        <PairPlot
                            xAxis={xAxis}
                            yAxis={yAxis}
                            pairs={pairs}
                            fit
                            fitLabel={`slope = ${fixed(line.slope, 2)}`}
                            locked={lineFixed ? pinned : []}
                            onMove={movePair}
                            dragAxes={lineFixed ? 'y' : 'xy'}
                            description={
                                lineFixed
                                    ? `${n} ${critter.many} by ${xAxis.measure} and ${yAxis.measure}, with their least-squares line fixed. The leftmost and rightmost are locked; the others can be moved up and down.`
                                    : `${n} ${critter.many} by ${xAxis.measure} and ${yAxis.measure}, with a least-squares line re-estimated as any of them moves.`
                            }
                        />
                        {controls}
                    </Field>
                </div>
            ),
        },
    ];

    return <Walkthrough steps={steps} current={state.step} onChange={(step) => update({ step })} />;
}

// Decimal places that show the mean of `n` values exactly: the values sit on
// a grid of `critter.step`, so the mean sits on a grid of `step / n`.
function meanPlaces(critter: Critter, n: number): number {
    const grain = critter.step / n;
    for (let places = critter.digits; places < critter.digits + 4; places++) {
        const scaled = grain * 10 ** places;
        if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return places;
    }

    return critter.digits + 2;
}

// A number for TeX: hyphen-minus is typeset as a minus sign there, and a
// rounded zero loses its sign.
const texNumber = (value: number, places: number) => {
    const text = value.toFixed(places);

    return Number(text) === 0 ? text.replace('-', '') : text;
};

// Terms joined by `+`, at most four to a line and spread evenly across the
// lines, so a long sum wraps inside its card even on a phone.
function sumLines(head: string, terms: string[]): string[] {
    const count = Math.ceil(terms.length / 4);
    const width = Math.ceil(terms.length / count);
    const lines = Array.from({ length: count }, (_, i) => terms.slice(i * width, i * width + width).join(' + '));

    return [`${head}${lines[0]}`, ...lines.slice(1).map((line) => `&\\quad + ${line}`)];
}

// The locked value worked out from the mean and every other value.
function forcedLines(critter: Critter, values: number[], locked: number, places: number): string[] {
    const n = values.length;
    const k = locked + 1;
    const center = mean(values);
    const others = values.filter((_, i) => i !== locked);
    const rest = others.reduce((sum, value) => sum + value, 0);
    const unit = `\\text{ ${critter.unit}}`;
    // Long sums show their first and last three terms.
    const shown = others.map((value) => texNumber(value, critter.digits));
    const terms = shown.length > 10 ? [...shown.slice(0, 3), '\\cdots', ...shown.slice(-3)] : shown;
    terms[0] = `(${terms[0]}`;
    terms[terms.length - 1] += ')';

    return [
        `\\bar{x} &= ${texNumber(center, places)}${unit}`,
        `x_{${k}} &= n\\bar{x} - \\textstyle\\sum_{i \\ne ${k}} x_i`,
        ...sumLines(`&= ${n} \\times ${texNumber(center, places)} - `, terms),
        `&= ${texNumber(n * center, critter.digits)} - ${texNumber(rest, critter.digits)}`,
        `&= ${texNumber(values[locked], critter.digits)}${unit}`,
    ];
}

// The locked value's deviation, as the negative of the others' deviations.
function forcedDeviationLines(critter: Critter, values: number[], locked: number, places: number): string[] {
    const k = locked + 1;
    const center = mean(values);
    const others = values.filter((_, i) => i !== locked).map((value) => value - center);
    const rest = others.reduce((sum, d) => sum + d, 0);
    const unit = `\\text{ ${critter.unit}}`;

    return [
        `d_{${k}} &= -\\textstyle\\sum_{i \\ne ${k}} d_i`,
        `&= -(${texNumber(rest, places)})`,
        `&= ${texNumber(-rest, places)}${unit}`,
        `d_{${k}} &= x_{${k}} - \\bar{x}`,
        `&= ${texNumber(values[locked], critter.digits)} - ${texNumber(center, places)} = ${texNumber(values[locked] - center, places)}${unit}`,
    ];
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

const MEAN_BUTTON_STEP = 0.25;

interface MeanInputProps {
    value: number;
    places: number;
    unit: string;
    step: number;
    canDecrease: boolean;
    canIncrease: boolean;
    onChange: (mean: number) => void;
}

// A box for typing a new mean, applied on Enter or when the box loses focus.
// While it has focus, what the reader types stays as typed.
function MeanInput({ value, places, unit, step, canDecrease, canIncrease, onChange }: MeanInputProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const roundedMean = Math.round(value / MEAN_BUTTON_STEP) * MEAN_BUTTON_STEP;
    const commit = () => {
        const parsed = Number(draft);
        if (draft !== null && draft.trim() !== '' && Number.isFinite(parsed)) onChange(parsed);
        setDraft(null);
    };

    return (
        <Stepper
            label=""
            decreaseLabel="Decrease mean"
            increaseLabel="Increase mean"
            canDecrease={canDecrease}
            canIncrease={canIncrease}
            onDecrease={() => onChange(roundedMean - MEAN_BUTTON_STEP)}
            onIncrease={() => onChange(roundedMean + MEAN_BUTTON_STEP)}
            value={
                <label className="flex items-center gap-2">
                    Mean
                    <input
                        type="number"
                        inputMode="decimal"
                        step={step}
                        value={draft ?? value.toFixed(places)}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={commit}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') commit();
                        }}
                        className="w-24 rounded-lg border-2 border-rule bg-card px-2 py-0.5 text-right font-mono text-ink tabular-nums outline-none focus:border-ink max-lg:text-base"
                    />
                    <span className="font-normal">{unit}</span>
                </label>
            }
        />
    );
}

// The mean worked out from all ten values, when it is the number solved for.
function meanSolveLines(critter: Critter, values: number[], places: number): string[] {
    const n = values.length;
    const total = values.reduce((sum, value) => sum + value, 0);

    return [
        String.raw`\bar{x} &= \frac{x_1 + x_2 + \cdots + x_{${n}}}{${n}}`,
        String.raw`&= \frac{${texNumber(total, critter.digits)}}{${n}} = ${texNumber(total / n, places)}\text{ ${critter.unit}}`,
    ];
}

interface FreeValuesProps {
    critter: Critter;
    values: number[];
    locked: number;
    meanFixed: boolean;
    onChange: (change: { values?: number[]; locked?: number; meanFixed?: boolean }) => void;
    // Controls shown beside the mean box, such as the subject and sample size.
    children?: ReactNode;
    // Adds a chart of each critter's deviation from the mean, whose critters drag too.
    deviations?: boolean;
}

// Critters on a number line with a mean that is either fixed, so one locked
// critter is forced by the rest, or free, so it follows them all.
function FreeValues({ critter, values, locked, meanFixed, onChange, children, deviations = false }: FreeValuesProps) {
    const n = values.length;
    const center = mean(values);
    const places = meanPlaces(critter, n);
    const k = locked + 1;
    // The values a move was cut short at, because the locked critter reached the
    // end of the line. Any later change makes a new array, which clears the note.
    const [blockedAt, setBlockedAt] = useState<number[] | null>(null);
    const blocked = meanFixed && blockedAt === values;
    const changeMean = (target: number) => {
        const next = setMean(critter, values, locked, target);
        setBlockedAt(Math.abs(mean(next) - target) > critter.step / n / 2 ? next : null);
        onChange({ values: next, meanFixed: true });
    };
    const moveCritter = (index: number, value: number) => {
        if (!meanFixed) {
            onChange({ values: values.map((current, i) => (i === index ? value : current)) });
            return;
        }
        const next = moveFree(critter, values, locked, index, value);
        setBlockedAt(next[index] !== snap(critter, value) ? next : null);
        onChange({ values: next });
    };

    return (
        <>
            <ModeCards
                label="Fixed or free mean"
                active={meanFixed}
                onSelect={(fixes) => onChange({ meanFixed: fixes })}
                modes={[
                    {
                        key: true,
                        title: (
                            <LessonText as="span" name="freedom-mean-fixed-title">
                                Mean fixed: df = n − 1 = <>{n - 1}</>
                            </LessonText>
                        ),
                        lines: [
                            <LessonText as="span" name="freedom-mean-fixed-line-1">
                                One data point is not free to vary.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-fixed-line-2">
                                Drag any <>{critter.one}</> except the locked one.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-fixed-line-3">
                                The locked <>{critter.one}</> moves in a deterministic way, because it is not free to
                                vary.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-fixed-line-4">
                                Double-click any <>{critter.one}</> to make it the locked one.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-fixed-line-5">
                                Drag the mean, or type a new one, and the locked <>{critter.one}</> follows.
                            </LessonText>,
                        ],
                    },
                    {
                        key: false,
                        title: (
                            <LessonText as="span" name="freedom-mean-free-title">
                                Mean free: df = n = <>{n}</>
                            </LessonText>
                        ),
                        lines: [
                            <LessonText as="span" name="freedom-mean-free-line-1">
                                All <>{n}</> data points are free to vary.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-free-line-2">
                                Drag any <>{critter.one}</>, and the mean moves deterministically as a result of the
                                data.
                            </LessonText>,
                            <LessonText as="span" name="freedom-mean-free-line-3">
                                You cannot move the mean while it is free.
                            </LessonText>,
                        ],
                    },
                ]}
            />
            <LessonText name="freedom-click-the-lock-on-the" className="text-sm text-ink-3">
                Click the lock on the mean or either box to switch.
            </LessonText>
            <CritterLine
                critter={critter}
                values={values}
                locked={meanFixed ? locked : undefined}
                onPick={(index) => onChange({ locked: index, meanFixed: true })}
                onMove={moveCritter}
                lockedBlocked={blocked}
                reserveStackHeight={deviations}
                headroom={30}
                over={(scale) => (
                    <DraggableCenter
                        scale={scale}
                        value={center}
                        label={`mean = ${fixed(center, places)} ${critter.unit}`}
                        fixed={meanFixed}
                        name="Mean"
                        domain={critter.domain}
                        step={critter.step / n}
                        onChange={changeMean}
                        onToggle={() => onChange({ meanFixed: !meanFixed })}
                    />
                )}
                description={
                    meanFixed
                        ? `${n} ${critter.many} on a number line of ${critter.measure} in ${critter.unit} with their mean fixed at ${fixed(center, places)} ${critter.unit}. Point ${k} is locked. The others can be moved with the arrow keys.`
                        : `${n} ${critter.many} on a number line of ${critter.measure} in ${critter.unit} with a free mean of ${fixed(center, places)} ${critter.unit}. Each can be moved with the arrow keys.`
                }
            />
            <p role="status" className="min-h-5 text-center text-sm text-red">
                {blocked ? `The locked point is at the end of the line. Double-click another point to lock it.` : ''}
            </p>
            <div className="flex flex-col items-center gap-3">
                <MeanInput
                    value={center}
                    places={places}
                    unit={critter.unit}
                    step={critter.step / n}
                    canDecrease={values[locked] > critter.domain[0]}
                    canIncrease={values[locked] < critter.domain[1]}
                    onChange={changeMean}
                />
                {children}
            </div>
            {deviations && (
                <>
                    <LessonText name="freedom-drag-or-its-bar-to" className="text-sm text-ink-3">
                        Drag <>{meanFixed ? 'an unlocked' : 'any'}</> <>{critter.one}</> or its bar to change its{' '}
                        <>{critter.measure}</>.
                    </LessonText>
                    <DeviationChart
                        critter={critter}
                        values={values}
                        mean={center}
                        places={places}
                        selected={meanFixed ? locked : -1}
                        onSelect={(index) => onChange({ locked: index, meanFixed: true })}
                        onMove={moveCritter}
                        selectedFixed={meanFixed}
                    />
                </>
            )}
        </>
    );
}
