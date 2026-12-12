import { Link } from '@inertiajs/react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { type FreedomState, varianceExamples } from '@/lib/freedom';

interface Props {
    state: FreedomState;
    update: (change: Partial<FreedomState>) => void;
}

export function PopulationMeanControl({ state, update }: Props) {
    return (
        <NumberControl
            label="Population mean"
            value={state.populationMean}
            min={3}
            max={15}
            onChange={(populationMean) => update({ populationMean })}
        />
    );
}

export function VarianceExample({ state, update }: Props) {
    const { populationMean, errorSize } = state;
    const samples = varianceExamples(populationMean, errorSize);
    const [low, middle, high] = samples;
    const reduction = low.populationSS - low.sampleSS;

    return (
        <>
            <p>
                When we calculate a confidence interval for a population mean, we need to know how much the sample mean
                varies from sample to sample. We call the standard deviation of the{' '}
                <Link
                    href="/concepts/sampling-distributions/averages#add-sample-means"
                    className="text-series-1 underline underline-offset-2"
                >
                    sampling distribution of the mean
                </Link>{' '}
                the standard error of the mean.
            </p>
            <p>
                For a random sample of <Tex>n</Tex> independent observations, we estimate the standard error by dividing
                the sample standard deviation <Tex>s</Tex> by the square root of the sample size.
            </p>
            <Tex display>{String.raw`\widehat{\mathrm{SE}}(\bar{x}) = \frac{s}{\sqrt{n}}`}</Tex>
            <p>
                To calculate <Tex>s</Tex>, we first estimate the population mean. As we saw in the previous step, we use
                up one degree of freedom in the process. Something else happens when we use the sample mean to calculate
                the deviations.
            </p>
            <h3 className="mt-3 text-lg font-semibold text-ink">Sampling error</h3>
            <p>
                Suppose the population mean is {populationMean}. We draw a sample of five observations and get a sample
                mean of {low.sampleMean}. The sampling error is the difference between the two means.
            </p>
            <Tex display>{String.raw`\bar{x}-\mu = ${low.sampleMean} - ${populationMean} = ${low.error}`}</Tex>
            <div className="flex flex-wrap gap-2">
                <PopulationMeanControl state={state} update={update} />
                <NumberControl
                    label="Size of the error"
                    min={0}
                    max={2}
                    step={0.5}
                    value={errorSize}
                    onChange={(errorSize) => update({ errorSize })}
                />
            </div>
            <p>
                {errorSize === 0
                    ? 'All three sample means equal the population mean. Increase the size of the error to see what changes.'
                    : `On the left, our sample mean is ${errorSize} too low. In the middle, it equals the population mean. On the right, it’s ${errorSize} too high.`}{' '}
                We’ve kept the spread of the five observations the same in each sample.
            </p>
            <p>
                For each sample, we calculate the sum of squared deviations (SS) twice. First we subtract the population
                mean from each observation, square the differences, and add them up. Then we repeat the calculation
                using the sample’s own mean.
            </p>
            <table className="w-full table-fixed text-right text-sm tabular-nums sm:text-base">
                <caption className="sr-only">
                    Three samples of five from a population with mean {populationMean}
                </caption>
                <thead>
                    <tr className="border-b border-rule text-ink">
                        <th scope="col" className="w-2/5 py-2 text-left">
                            Observation
                        </th>
                        {['Sample 1', 'Sample 2', 'Sample 3'].map((label) => (
                            <th key={label} scope="col">
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {middle.observations.map((_, i) => (
                        <tr key={i}>
                            <th scope="row" className="py-1 text-left font-normal">
                                {i + 1}
                            </th>
                            {samples.map((sample, j) => (
                                <td key={j}>{sample.observations[i]}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                <tfoot className="border-t border-rule">
                    <tr>
                        <th scope="row" className="py-1.5 text-left">
                            Sample mean
                        </th>
                        {samples.map((sample, j) => (
                            <td key={j}>{sample.sampleMean}</td>
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className="pb-2 text-left font-normal">
                            Sampling error
                        </th>
                        {samples.map(({ error }, j) => (
                            <td key={j}>{error === 0 ? 0 : error > 0 ? `+${error}` : `−${-error}`}</td>
                        ))}
                    </tr>
                    <tr className="border-t border-rule">
                        <th scope="row" className="py-2 text-left font-normal">
                            SS around the population mean ({populationMean})
                        </th>
                        {samples.map((sample, j) => (
                            <td key={j}>{sample.populationSS}</td>
                        ))}
                    </tr>
                    <tr className="bg-paper-2 font-semibold text-ink">
                        <th scope="row" className="py-2 text-left">
                            SS around the sample mean
                        </th>
                        {samples.map((sample, j) => (
                            <td key={j}>{sample.sampleSS}</td>
                        ))}
                    </tr>
                </tfoot>
            </table>
            <h3 className="mt-3 text-lg font-semibold text-ink">The sample mean minimizes the sum of squares</h3>
            <p>
                {errorSize === 0 ? (
                    <>When the two means agree, we get the same sum of squares either way.</>
                ) : (
                    <>
                        In the first sample, our mean is {low.sampleMean}. In the third, it’s {high.sampleMean}. The two
                        errors cancel out. But in both samples, using the sample mean in place of {populationMean}{' '}
                        reduces the sum of squares by {reduction}, from {low.populationSS} to {low.sampleSS}. In the
                        middle sample the means agree, so the sum stays the same.
                    </>
                )}
            </p>
            <p>
                For any given sample, we get the smallest sum of squared deviations when we measure from its own mean.
                If we move the point we measure from, some observations may get closer, but the increases in the other
                squared deviations more than offset the decreases.
            </p>
            <p>
                If we knew the population mean, we could divide the sum of squared deviations from it by <Tex>n</Tex>{' '}
                and get the population variance on average. When we use the sample mean, we start with a smaller sum
                whenever the two means differ. Dividing by <Tex>n</Tex> now gives us an estimate that’s too low on
                average. We correct this bias by dividing by <Tex>n - 1</Tex>.
            </p>
        </>
    );
}
