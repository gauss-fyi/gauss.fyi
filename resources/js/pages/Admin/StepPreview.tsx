import {
    DegreesOfFreedomTable,
    RegressionEquation,
    meanPlaces,
    meanSolveLines,
    SampleVariance,
} from '@/components/concept/FreedomCalculations';
import { Derivation } from '@/components/math/Derivation';
import { defaultFreedomState, measureOf, varianceExamples } from '@/lib/freedom';
import { fixed, mean } from '@/lib/spread';
import { Prose, type ProseSlots } from '@/components/concept/Prose';
import { correctionSlots } from '@/components/concept/VarianceCorrection';
import { axesOf } from '@/lib/covariance';
import type { EditableBlock } from './editorSteps';

// Use the lesson's initial observations. The draft page runs the actual controls.
const defaults = defaultFreedomState();
function exampleSlots(): ProseSlots {
    const { critter, sample, populationMean, sampleSize } = defaults;
    const [x, y] = axesOf(critter);
    const subject = measureOf(critter);
    const places = meanPlaces(subject, sample.length);
    return {
        regressionEquation: <RegressionEquation x={x.measure} y={y.measure} />,
        degreesOfFreedomTable: <DegreesOfFreedomTable />,
        sampleMeanCalculation: <Derivation lines={meanSolveLines(subject, sample, places)} />,
        varianceCalculation: <SampleVariance critter={subject} sample={sample} />,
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
        divisor: sampleSize,
    };
}
const examples = exampleSlots();

export function StepPreview({ block, path }: { block: EditableBlock; path: string }) {
    if (!['standard-deviation/spread', 'covariance/paired-data', 'degrees-of-freedom/free-values'].includes(path))
        return <Prose text={block.body} previewSlots />;
    const slots = { ...examples };
    if (block.block_key === 'variance-bias') {
        const { populationMean, errorSize, sampleSize } = defaults;
        Object.assign(slots, correctionSlots({ populationMean, samples: varianceExamples(populationMean, errorSize) }));
        slots.sampleSize = sampleSize;
        slots.expectedEstimate = <strong>{Number(((3 * (sampleSize - 1)) / sampleSize).toFixed(3))} on average</strong>;
        slots.expectedMiss = <strong className="text-bias">{Number((100 / sampleSize).toFixed(1))}% below</strong>;
    }
    return <Prose text={block.body} slots={slots} previewSlots />;
}
