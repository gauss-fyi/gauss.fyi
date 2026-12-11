import { Choices } from '@/components/controls/Choices';
import { ModeCards } from '@/components/controls/ModeCards';
import { Field } from '@/components/controls/Field';
import { Select } from '@/components/controls/Select';
import { Derivation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';
import { DraggableCenter } from '@/components/viz/CenterMarker';
import { CritterLine } from '@/components/viz/CritterLine';
import { useMemo, useState } from 'react';

import { DataFrame, columnName } from '@/components/viz/DataFrame';
import { DeviationChart, squareUnit } from '@/components/viz/DeviationChart';
import { Histogram } from '@/components/viz/Histogram';
import { PairPlot } from '@/components/viz/PairPlot';
import { axesOf } from '@/lib/covariance';
import {
    FREEDOM_SIZES,
    type FreedomState,
    SAMPLE_SIZES,
    SAMPLES,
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
    varianceRuns,
} from '@/lib/freedom';
import { type Critter, type CritterId, SUBJECTS, fixed, mean, snap } from '@/lib/spread';

import { type Step, Walkthrough } from './Walkthrough';

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

// What degrees of freedom are, starting from a mean that pins one value down.
export function FreedomWalkthrough({ state, update }: Props) {
    const critter = measureOf(state.critter);
    const { values, n, locked } = state;
    const center = mean(values);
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
    // Setting the mean, by dragging or typing, fixes it.
    // Whether the last move was cut short because the locked critter reached the end of the line.
    const [blocked, setBlocked] = useState(false);
    const changeMean = (target: number) => {
        const next = setMean(critter, values, locked, target);
        setBlocked(Math.abs(mean(next) - target) > critter.step / n / 2);
        update({ values: next, meanFixed: true });
    };
    const lockPoint = (index: number) => {
        setBlocked(false);
        update({ locked: index });
    };
    const moveCritter = (index: number, value: number) => {
        if (!meanFixed) {
            setBlocked(false);
            update({ values: values.map((current, i) => (i === index ? value : current)) });
            return;
        }
        const next = moveFree(critter, values, locked, index, value);
        setBlocked(next[index] !== snap(critter, value));
        update({ values: next });
    };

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

    // The variance experiment: many samples from a known population.
    const runs = useMemo(() => varianceRuns(critter, state.size, state.seed), [critter, state.size, state.seed]);
    const averageByN = runs.byN.reduce((sum, value) => sum + value, 0) / SAMPLES;
    const averageByDf = runs.byDf.reduce((sum, value) => sum + value, 0) / SAMPLES;
    const squared = squareUnit(critter.unit);
    // The sample of ten on the sample standard deviation step, its mean, and the
    // point whose deviation is worked out from the others.
    const { sample, solveFor } = state;
    const sampleMean = mean(sample);
    const samplePlaces = meanPlaces(critter, SAMPLE_OF);
    const solvingMean = solveFor === SAMPLE_OF;
    // Whether the last edit stopped short because the solved value reached the end of the scale.
    const [sampleBlocked, setSampleBlocked] = useState(false);
    const setSampleValue = (index: number, value: number) => {
        const wanted = snap(critter, value);
        const next = solvingMean
            ? sample.map((current, i) => (i === index ? wanted : current))
            : moveFree(critter, sample, solveFor, index, wanted);
        setSampleBlocked(next[index] !== wanted);
        update({ sample: next });
    };
    const setSampleMean = (target: number) => {
        const next = setMean(critter, sample, solveFor, target);
        setSampleBlocked(Math.abs(mean(next) - target) > critter.step / SAMPLE_OF / 2);
        update({ sample: next });
    };
    const solveForIndex = (index: number) => {
        setSampleBlocked(false);
        update({ solveFor: index });
    };
    // The histograms reach the 99.5th percentile of the larger estimates, so a
    // large sample's narrow pile fills the chart rather than a sliver of it.
    const histogramTop = useMemo(() => {
        const sorted = Float64Array.from(runs.byDf).sort();

        return Math.max(1.3 * runs.variance, sorted[Math.floor(0.995 * (sorted.length - 1))]);
    }, [runs]);
    const varianceDigits = critter.digits + 2;

    const controls = (sized = true) => (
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
            {sized && (
                <Select
                    label="How many"
                    value={String(n)}
                    options={FREEDOM_SIZES.map((size) => ({
                        value: String(size),
                        label: `${size} ${critter.many}`,
                    }))}
                    onChange={(size) => redraw({ n: Number(size), locked: Number(size) - 1 })}
                />
            )}
            <button type="button" className="btn btn-sm" onClick={() => redraw({ seed: state.seed + 1 })}>
                Draw again
            </button>
        </div>
    );

    const steps: Step[] = [
        {
            label: 'The concept',
            title: 'The concept behind degrees of freedom',
            slots: { n, free: n - 1, one: critter.one, many: critter.many },
            body: (
                <>
                    <p>Suppose we have three numbers and their mean, but one number is missing:</p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`x = [1, 2, ?], \quad \bar{x} = 2`}
                    </Tex>
                    <p>The mean determines the missing number:</p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} \frac{1 + 2 + x_3}{3} &= 2 \\[6pt] 1 + 2 + x_3 &= 6 \\[6pt] x_3 &= 3 \end{aligned}`}
                    </Tex>
                    <p>Any one of the three numbers can be the unknown:</p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} x &= [1, ?, 3], \quad \bar{x} = 2 \\[6pt] x_2 &= 6 - 1 - 3 = 2 \end{aligned}`}
                    </Tex>
                    <p>The mean can be the unknown instead:</p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\begin{aligned} x &= [1, 2, 3], \quad \bar{x} = {?} \\[6pt] \bar{x} &= \frac{1 + 2 + 3}{3} = 2 \end{aligned}`}
                    </Tex>
                    <p>
                        These are restatements of the same basic problem. In each formulation, there are four quantities
                        (three values and their mean), tied together by one equation. As long as there is only one
                        unknown, we can solve for it.
                    </p>
                    <p>
                        So once we know the mean, two of the three values are free to vary, but the third is not.
                        Another way of putting this is that the data have two degrees of freedom: <Tex>n - 1</Tex>.
                    </p>
                    <p>
                        <strong>Degrees of freedom</strong> are the number of values in a calculation that are free to
                        vary.
                    </p>
                </>
            ),
            figure: (
                <div className="flex flex-col gap-8">
                    <Field heading="Explore degrees of freedom">
                        <ModeCards
                            label="Fixed or free mean"
                            active={meanFixed}
                            onSelect={(fixes) => update({ meanFixed: fixes })}
                            modes={[
                                {
                                    key: true,
                                    title: `Mean fixed: df = n − 1 = ${n - 1}`,
                                    lines: [
                                        'One data point is not free to vary.',
                                        `Drag any ${critter.one} except the locked one.`,
                                        `The locked ${critter.one} moves in a deterministic way, because it is not free to vary.`,
                                        `Double-click any ${critter.one} to make it the locked one.`,
                                        `Drag the mean, or type a new one, and the locked ${critter.one} follows.`,
                                    ],
                                },
                                {
                                    key: false,
                                    title: `Mean free: df = n = ${n}`,
                                    lines: [
                                        `All ${n} data points are free to vary.`,
                                        `Drag any ${critter.one}, and the mean moves deterministically as a result of the data.`,
                                        'You cannot move the mean while it is free.',
                                    ],
                                },
                            ]}
                        />
                        <p className="text-sm text-ink-3">Click the lock on the mean or either box to switch.</p>
                        <CritterLine
                            critter={critter}
                            values={values}
                            locked={meanFixed ? locked : undefined}
                            onPick={(index) => {
                                setBlocked(false);
                                update({ locked: index, meanFixed: true });
                            }}
                            onMove={moveCritter}
                            lockedBlocked={meanFixed && blocked}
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
                                    onToggle={() => update({ meanFixed: !meanFixed })}
                                />
                            )}
                            description={
                                meanFixed
                                    ? `${n} ${critter.many} on a number line of ${critter.measure} in ${critter.unit}, with their mean fixed at ${fixed(center, places)} ${critter.unit}. ${capitalize(critter.one)} ${k} is locked; the others can be moved with the arrow keys.`
                                    : `${n} ${critter.many} on a number line of ${critter.measure} in ${critter.unit}, with a free mean of ${fixed(center, places)} ${critter.unit}. Each can be moved with the arrow keys.`
                            }
                        />
                        <p role="status" className="min-h-5 text-center text-sm text-red">
                            {meanFixed && blocked
                                ? `The locked ${critter.one} is at the end of the line. Lock a different ${critter.one} to keep going.`
                                : ''}
                        </p>
                        <div className="flex flex-col items-center gap-3">
                            <MeanInput
                                value={center}
                                places={places}
                                unit={critter.unit}
                                step={critter.step / n}
                                onChange={changeMean}
                            />
                            {controls()}
                        </div>
                    </Field>
                    {meanFixed && (
                        <>
                            <Field heading="Locked point">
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
                            <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
                                <Field heading={`Point ${k}, forced by the mean`}>
                                    <Derivation lines={forcedLines(critter, values, locked, places)} />
                                </Field>
                                <Field heading={`Deviation of point ${k}`}>
                                    <Derivation lines={forcedDeviationLines(critter, values, locked, places)} />
                                </Field>
                            </div>
                        </>
                    )}
                </div>
            ),
        },
        {
            label: 'Estimation & DF',
            title: 'Estimation of parameters and degrees of freedom',
            slots: { n, df: n - 2 },
            body: (
                <>
                    <p>
                        Each quantity we estimate from the data uses up one degree of freedom. When we calculate a
                        sample mean, that counts as one estimate, so it leaves <Tex>n - 1</Tex> degrees of freedom.
                    </p>
                    <p>
                        Now, consider if we use this data to estimate a simple least squares regression, such as below:
                    </p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\text{${yAxis.measure}}_i = \beta_0 + \beta_1 \, \text{${xAxis.measure}}_i + \varepsilon_i`}
                    </Tex>
                    <p>
                        To draw a line of best fit through the points, we need an intercept and a slope. In this case,
                        once the line is fixed, two of the points are forced, and <Tex>n - 2</Tex> are free.
                    </p>
                    <p>
                        In general, estimating <Tex>k</Tex> parameters from <Tex>n</Tex> values leaves{' '}
                        <Tex>{String.raw`\text{df} = n - k`}</Tex>.
                    </p>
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
                    <Field heading="Explore degrees of freedom">
                        <ModeCards
                            label="Fixed or free line"
                            active={lineFixed}
                            onSelect={(fixes) => update({ lineFixed: fixes })}
                            modes={[
                                {
                                    key: true,
                                    title: `Line fixed: df = n − 2 = ${n - 2}`,
                                    lines: [
                                        'Two data points are not free to vary.',
                                        `Drag any ${critter.one} up or down except the locked ones.`,
                                        `The locked ${critter.many} move in a deterministic way, so the intercept and slope stay put.`,
                                    ],
                                },
                                {
                                    key: false,
                                    title: `Line free: df = n = ${n}`,
                                    lines: [
                                        `All ${n} data points are free to vary.`,
                                        `Drag any ${critter.one} in any direction, and the line is re-estimated.`,
                                    ],
                                },
                            ]}
                        />
                        <p className="text-sm text-ink-3">Click either box to switch.</p>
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
                        {controls()}
                    </Field>
                </div>
            ),
        },
        {
            label: 'DF & sample SD',
            title: 'Degrees of freedom and the sample standard deviation',
            slots: { size: state.size },
            body: (
                <>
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
                                setSampleBlocked(false);
                                update({
                                    sampleSeed: state.sampleSeed + 1,
                                    sample: drawSample(critter, state.sampleSeed + 1),
                                });
                            }}
                        >
                            Draw a new sample
                        </button>
                    </div>
                    <p>
                        Suppose we collect a random sample of {SAMPLE_OF} {critter.many} from the population of all{' '}
                        {critter.many}. Here’s the data:
                    </p>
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
                    <p>
                        We calculate a mean of {fixed(sampleMean, samplePlaces)} {critter.unit}.
                    </p>
                    <p>
                        Now, we want to calculate the standard deviation, so we calculate all the deviations from the
                        mean:
                    </p>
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
                    <p>
                        But wait: when calculating the deviations in each row, we used the sample mean. This means that
                        not every one of our data points is allowed to vary, just like we showed in{' '}
                        <button
                            type="button"
                            className="font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
                            onClick={() => update({ step: 0 })}
                        >
                            the first step
                        </button>
                        .
                    </p>
                    <Field
                        heading="Set any ten numbers, and the eleventh is solved"
                        hint="Type a new weight or mean, or choose which number to solve for."
                    >
                        <SolveTable
                            critter={critter}
                            values={sample}
                            places={samplePlaces}
                            solveFor={solveFor}
                            onSolveFor={solveForIndex}
                            onValue={setSampleValue}
                            onMean={setSampleMean}
                        />
                        <p role="status" className="min-h-5 text-sm text-red">
                            {sampleBlocked
                                ? `${solvingMean ? 'That' : `${capitalize(critter.one)} ${solveFor + 1}`} would leave the scale, so the change stopped at its end.`
                                : ''}
                        </p>
                        <DeviationChart
                            critter={critter}
                            values={sample}
                            mean={sampleMean}
                            places={samplePlaces}
                            selected={solvingMean ? -1 : solveFor}
                            onSelect={solveForIndex}
                        />
                        <Derivation
                            lines={
                                solvingMean
                                    ? meanSolveLines(critter, sample, samplePlaces)
                                    : forcedLines(critter, sample, solveFor, samplePlaces)
                            }
                        />
                    </Field>
                    <p>
                        Whether we divide the sum of squares by <Tex>n</Tex> or <Tex>n - 1</Tex> matters when the data
                        are a sample from a larger population.
                    </p>
                    <p>
                        We measure deviations from the sample mean <Tex>{String.raw`\bar{x}`}</Tex>, which sits in the
                        middle of the sample by construction. No other center gives a smaller sum of squares, including
                        the population mean <Tex>\mu</Tex>:
                    </p>
                    <Tex display className="overflow-x-auto text-ink">
                        {String.raw`\sum_{i=1}^{n} (x_i - \bar{x})^2 \le \sum_{i=1}^{n} (x_i - \mu)^2`}
                    </Tex>
                    <p>
                        The sum of squares around <Tex>{String.raw`\bar{x}`}</Tex> is never larger than around{' '}
                        <Tex>\mu</Tex>. So dividing it by <Tex>n</Tex> tends to underestimate the population variance{' '}
                        <Tex>\sigma^2</Tex>. On average the estimate equals <Tex>{String.raw`(n - 1)/n`}</Tex> of{' '}
                        <Tex>\sigma^2</Tex>. Dividing by the remaining degrees of freedom (<Tex>n - 1</Tex>) removes the
                        bias. This is called Bessel’s correction.
                    </p>
                    <p>
                        Bessel’s correction makes the sample variance unbiased. The sample standard deviation (its
                        square root) still underestimates the population standard deviation slightly on average.
                    </p>
                </>
            ),
            figure: (
                <div className="flex flex-col gap-8">
                    <Field heading={`How many ${critter.many} per sample?`}>
                        <Choices
                            label="Sample size"
                            options={SAMPLE_SIZES.map((size) => ({ key: String(size), label: String(size) }))}
                            selected={String(state.size)}
                            onSelect={(key) => update({ size: Number(key) })}
                        />
                    </Field>
                    {(
                        [
                            ['Sum of squares ÷ n', runs.byN],
                            ['Sum of squares ÷ (n − 1)', runs.byDf],
                        ] as const
                    ).map(([heading, values], i) => (
                        <Field key={heading} heading={heading}>
                            <Histogram
                                values={values}
                                count={SAMPLES}
                                domain={[0, histogramTop]}
                                bins={42}
                                markers={[
                                    {
                                        value: runs.variance,
                                        label: `true σ² = ${fixed(runs.variance, varianceDigits)}`,
                                    },
                                    {
                                        value: i === 0 ? averageByN : averageByDf,
                                        label: `mean of ${i === 0 ? 'SS/n' : 'SS/(n − 1)'} = ${fixed(i === 0 ? averageByN : averageByDf, varianceDigits)}`,
                                        tone: 'series-3',
                                    },
                                ]}
                                label={`variance estimate (${squared})`}
                                format={(tick) => String(Number(tick.toFixed(4)))}
                                description={`${SAMPLES.toLocaleString()} variance estimates from samples of ${state.size} ${critter.many}. Each is the sum of squares divided by ${heading.includes('− 1') ? 'n − 1' : 'n'}.`}
                            />
                        </Field>
                    ))}
                    <Field heading={`Over ${SAMPLES.toLocaleString()} samples`}>
                        <Derivation
                            lines={[
                                String.raw`\sigma^2 &= ${runs.variance.toFixed(varianceDigits)}`,
                                String.raw`\text{mean of } \tfrac{\text{SS}}{n} &= ${averageByN.toFixed(varianceDigits)} \approx \tfrac{n-1}{n}\sigma^2 = ${(((state.size - 1) / state.size) * runs.variance).toFixed(varianceDigits)}`,
                                String.raw`\text{mean of } \tfrac{\text{SS}}{n-1} &= ${averageByDf.toFixed(varianceDigits)} \approx \sigma^2`,
                            ]}
                        />
                    </Field>
                    {controls(false)}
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

interface MeanInputProps {
    value: number;
    places: number;
    unit: string;
    step: number;
    onChange: (mean: number) => void;
}

// A box for typing a new mean, applied on Enter or when the box loses focus.
// While it has focus, what the reader types stays as typed.
function MeanInput({ value, places, unit, step, onChange }: MeanInputProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const commit = () => {
        const parsed = Number(draft);
        if (draft !== null && draft.trim() !== '' && Number.isFinite(parsed)) onChange(parsed);
        setDraft(null);
    };

    return (
        <label className="flex items-center gap-2 rounded-full bg-paper-2 py-1 pr-3.5 pl-3.5 text-sm font-semibold text-ink-2">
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
                className="w-24 rounded-lg border-2 border-rule bg-card px-2 py-0.5 text-right font-mono text-ink tabular-nums outline-none focus:border-ink"
            />
            <span className="font-normal">{unit}</span>
        </label>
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

interface SolveTableProps {
    critter: Critter;
    values: number[];
    places: number;
    // Which number is solved for: a value's index, or values.length for the mean.
    solveFor: number;
    onSolveFor: (index: number) => void;
    onValue: (index: number, value: number) => void;
    onMean: (mean: number) => void;
}

// The sample as a data frame whose values and mean can all be typed in, except
// the one marked as solved, which is worked out from the rest.
function SolveTable({ critter, values, places, solveFor, onSolveFor, onValue, onMean }: SolveTableProps) {
    const center = mean(values);
    const rows = [
        ...values.map((value, i) => ({ key: i, id: String(i + 1), value, digits: critter.digits })),
        { key: values.length, id: 'mean', value: center, digits: places },
    ];
    const cell = 'px-3 py-1.5 sm:px-5';

    return (
        <div className="flex w-fit max-w-full flex-col overflow-hidden rounded-xl border-2 border-ink bg-card shadow-[2px_2px_0_var(--color-ink)]">
            <div className="overflow-x-auto">
                <table className="w-full font-mono text-xs text-ink tabular-nums">
                    <caption className="sr-only">
                        The sample's {critter.measure} values and their mean, with one of them solved from the others
                    </caption>
                    <thead className="bg-paper-2">
                        <tr>
                            <th scope="col" className={`${cell} pt-3 pb-2 text-left font-semibold`}>
                                {columnName(critter.one, 'id')}
                            </th>
                            <th scope="col" className={`${cell} pt-3 pb-2 text-right font-semibold`}>
                                {columnName(critter.measure, critter.unit)}
                            </th>
                            <th scope="col" className={`${cell} pt-3 pb-2 text-right font-semibold`}>
                                deviation
                            </th>
                            <th scope="col" className={`${cell} pt-3 pb-2 text-center font-semibold`}>
                                solve_for
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => {
                            const solved = row.key === solveFor;
                            const isMean = row.key === values.length;
                            const label = isMean ? 'the mean' : `${critter.one} ${row.id}`;

                            return (
                                <tr
                                    key={row.key}
                                    className={`${isMean ? 'border-t-2 border-ink' : 'border-t border-rule'} ${solved ? 'bg-paper-2' : ''}`}
                                >
                                    <th scope="row" className={`${cell} text-left font-normal text-ink-3`}>
                                        {row.id}
                                    </th>
                                    <td className={`${cell} text-right`}>
                                        {solved ? (
                                            <span className="text-ink-3">{fixed(row.value, row.digits)}</span>
                                        ) : (
                                            <NumberCell
                                                value={row.value}
                                                digits={row.digits}
                                                step={isMean ? critter.step / values.length : critter.step}
                                                label={`${capitalize(label)}'s ${critter.measure} in ${critter.unit}`}
                                                onCommit={(value) => (isMean ? onMean(value) : onValue(row.key, value))}
                                            />
                                        )}
                                    </td>
                                    <td className={`${cell} text-right text-ink-2`}>
                                        {isMean ? '' : fixed(row.value - center, places)}
                                    </td>
                                    <td className={`${cell} text-center`}>
                                        <input
                                            type="radio"
                                            name="solve-for"
                                            checked={solved}
                                            onChange={() => onSolveFor(row.key)}
                                            aria-label={`Solve for ${label}`}
                                            className="size-4 accent-ink"
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

interface NumberCellProps {
    value: number;
    digits: number;
    step: number;
    label: string;
    onCommit: (value: number) => void;
}

// A number typed into a table cell, applied on Enter or when the cell loses focus.
function NumberCell({ value, digits, step, label, onCommit }: NumberCellProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const commit = () => {
        const parsed = Number(draft);
        if (draft !== null && draft.trim() !== '' && Number.isFinite(parsed)) onCommit(parsed);
        setDraft(null);
    };

    return (
        <input
            type="number"
            inputMode="decimal"
            step={step}
            aria-label={label}
            value={draft ?? value.toFixed(digits)}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === 'Enter') commit();
            }}
            className="w-20 rounded-md border border-rule bg-card px-1.5 py-0.5 text-right font-mono text-ink tabular-nums outline-none focus:border-ink"
        />
    );
}
