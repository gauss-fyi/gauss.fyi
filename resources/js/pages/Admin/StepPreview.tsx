import {
    DegreesOfFreedomTable,
    RegressionEquation,
    meanPlaces,
    meanSolveLines,
    SampleVariance,
    Reduction,
    DifferenceInSS,
    SampleDeviation,
} from '@/components/concept/FreedomCalculations';
import { Derivation } from '@/components/math/Derivation';
import { defaultFreedomState, measureOf, varianceExamples } from '@/lib/freedom';
import { fixed, mean } from '@/lib/spread';
import { InlineProse, Prose, type ProseSlots } from '@/components/concept/Prose';
import { Tex } from '@/components/math/Tex';
import { axesOf } from '@/lib/covariance';
import type { EditableBlock } from './editorSteps';

// Use the lesson's initial observations. The draft page runs the actual controls.
const defaults = defaultFreedomState();
function exampleSlots(): ProseSlots {
    const { critter, sample, populationMean, errorSize, sampleSize } = defaults;
    const [x, y] = axesOf(critter);
    const subject = measureOf(critter);
    const places = meanPlaces(subject, sample.length);
    const [outer, second, , , fifth] = varianceExamples(populationMean, errorSize);
    const first = fifth.observations[0];
    return {
        regressionEquation: <RegressionEquation x={x.measure} y={y.measure} />,
        degreesOfFreedomTable: <DegreesOfFreedomTable />,
        sampleMeanCalculation: <Derivation lines={meanSolveLines(subject, sample, places)} />,
        varianceCalculation: <SampleVariance critter={subject} sample={sample} />,
        differenceInSS: <DifferenceInSS second={second} />,
        sample2Calculation: <Reduction sample={second} populationMean={populationMean} />,
        sample5Calculation: <Reduction sample={fifth} populationMean={populationMean} />,
        sample5Deviation: <SampleDeviation fifth={fifth} populationMean={populationMean} />,
        italicI: <em>i</em>,
        df: <em>df</em>,
        subject: subject.one,
        xMeasure: x.measure,
        yMeasure: y.measure,
        squaredUnit: subject.unit + '²',
        unit: subject.unit,
        firstStepLink: 'the first step',
        sampleSize: sample.length,
        sampleMean: fixed(mean(sample), places),
        populationMean,
        samplingError: errorSize,
        innerDecrease: second.reduction,
        outerDecrease: outer.reduction,
        divisor: sampleSize,
        exampleMean: populationMean,
        populationSS: second.populationSS,
        referenceMean: populationMean,
        sampleSS: second.sampleSS,
        difference: second.reduction,
        firstObservation: first,
        residual: <Tex>{`${first} - ${fifth.sampleMean} = ${first - fifth.sampleMean}`}</Tex>,
        error: <Tex>{`${fifth.sampleMean} - ${populationMean} = ${fifth.error}`}</Tex>,
        mean: populationMean,
        expectedSum: 5 * populationMean,
        observedSum: 5 * populationMean + 10,
        observedMean: <Tex>{`${5 * populationMean + 10} / 5 = ${populationMean + 2}`}</Tex>,
        samplingDistribution: 'sampling distribution of the mean',
    };
}
const examples = exampleSlots();

export function StepPreview({ block }: { block: EditableBlock }) {
    if (!block.parts) return <Prose text={block.body} previewSlots />;
    const slots = { ...examples };
    if (block.block_key === 'variance-bias') {
        const { populationMean, errorSize, sampleSize } = defaults;
        slots.sampleSize = sampleSize;
        slots.sampleMean = populationMean - errorSize;
        slots.expectedEstimate = <strong>{Number(((3 * (sampleSize - 1)) / sampleSize).toFixed(3))} on average</strong>;
        slots.expectedMiss = <strong className="text-bias">{Number((100 / sampleSize).toFixed(1))}% below</strong>;
    }
    for (const part of block.parts) {
        if (!('slot' in part) || part.slot in slots) continue;
        slots[part.slot] = part.tex ? (
            <Tex display className="overflow-x-auto text-ink">
                {part.tex}
            </Tex>
        ) : (
            <div className="rounded-xl border border-dashed border-rule px-3 py-4 text-center text-sm font-medium text-ink-3 first-letter:uppercase">
                {part.slot.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())}
            </div>
        );
    }
    return block.body.split(/\n\s*\n/).map((chunk, index) => {
        const text = chunk.trim();
        if (text.startsWith('### '))
            return (
                <h4 key={index} className="mt-3 font-semibold text-ink">
                    <InlineProse text={text.slice(4)} slots={slots} previewSlots />
                </h4>
            );
        return <Prose key={index} text={text} slots={slots} previewSlots />;
    });
}
