import { Link } from '@inertiajs/react';

import { Tex } from '@/components/math/Tex';
import type { varianceExamples } from '@/lib/freedom';

import { DifferenceInSS, Reduction, SampleDeviation } from './FreedomCalculations';

type Samples = ReturnType<typeof varianceExamples>;

interface Props {
    populationMean: number;
    samples: Samples;
    showSamplingLink?: boolean;
}

export function correctionSlots({ populationMean, samples, showSamplingLink }: Props) {
    const second = samples[1];
    const fifth = samples[4];
    const first = fifth.observations[0];
    const deviation = first - fifth.sampleMean;

    return {
        exampleMean: populationMean,
        twoSamplesTable: (
            <div className="overflow-x-auto">
                <table className="w-full text-right text-sm tabular-nums">
                    <caption className="sr-only">Two samples from the sampling error example</caption>
                    <thead>
                        <tr className="border-b border-rule">
                            <th scope="col" className="py-2 text-left">
                                Sample
                            </th>
                            <th scope="col" className="px-3 text-left">
                                Observations
                            </th>
                            <th scope="col">Mean</th>
                            <th scope="col" className="pl-3">
                                Sampling error
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {[2, 5].map((number) => {
                            const sample = samples[number - 1];
                            return (
                                <tr key={number}>
                                    <th scope="row" className="py-2 text-left">
                                        {number}
                                    </th>
                                    <td className="px-3 text-left">{sample.observations.join(', ')}</td>
                                    <td>{sample.sampleMean}</td>
                                    <td className="pl-3">
                                        {sample.error > 0 ? '+' : ''}
                                        {sample.error}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        ),
        populationSS: second.populationSS,
        referenceMean: populationMean,
        sampleSS: second.sampleSS,
        sampleMean: second.sampleMean,
        difference: second.reduction,
        differenceInSS: <DifferenceInSS second={second} />,
        sample2Calculation: <Reduction sample={second} populationMean={populationMean} />,
        sample5Calculation: <Reduction sample={fifth} populationMean={populationMean} />,
        firstObservation: first,
        residual: <Tex>{String.raw`${first} - ${fifth.sampleMean} = ${deviation}`}</Tex>,
        error: <Tex>{String.raw`${fifth.sampleMean} - ${populationMean} = ${fifth.error}`}</Tex>,
        sample5Deviation: <SampleDeviation fifth={fifth} populationMean={populationMean} />,
        samplingDistribution: showSamplingLink ? (
            <Link
                href="/concepts/sampling-distributions/averages#add-sample-means"
                className="text-series-1 underline underline-offset-2"
            >
                sampling distribution of the mean
            </Link>
        ) : (
            'sampling distribution of the mean'
        ),
        mean: populationMean,
        expectedSum: 5 * populationMean,
        observedSum: 5 * populationMean + 10,
        observedMean: <Tex>{`${5 * populationMean + 10} / 5 = ${populationMean + 2}`}</Tex>,
    };
}
