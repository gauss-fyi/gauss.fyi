import { Link } from '@inertiajs/react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { type FreedomState, varianceExamples } from '@/lib/freedom';

import { VarianceCorrection } from './VarianceCorrection';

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
    const [outer, inner, middle] = samples;

    return (
        <>
            {/* Erik’s opening through the sampling error example. Exclude from Gemini review unless explicitly requested. */}
            <p>
                When working with sample data, we often want to do more than estimate a population mean. We also want to
                quantify the uncertainty in our estimate, whether it’s a sample mean, a regression coefficient, or some
                other statistic.
            </p>
            <p>
                To construct a confidence interval, for example, we typically use the standard deviation of the sampling
                distribution of our statistic, often just called the <strong>standard error</strong>.
            </p>
            <p>For a sample mean, we estimate the standard error as</p>
            <Tex display>{String.raw`\widehat{\mathrm{SE}}(\bar{x}) = \frac{s}{\sqrt{n}}`}</Tex>
            <p>
                As you can see, this calculation depends on the sample standard deviation.{' '}
                <strong>Standard deviations are foundational to much of statistical inference.</strong>
            </p>
            <p>
                To calculate the sample standard deviation, we first calculate the sample mean and then the residuals,
                or deviations of each observation from that mean.
            </p>
            <p>
                When we use a sample mean to calculate residuals, we burn one degree of freedom in the data. As a
                consequence, if we divide the sum of the squared residuals (SS) by <Tex>n</Tex> instead of{' '}
                <Tex>n - 1</Tex>, we underestimate the population variance on average.
            </p>
            <p>Why?</p>
            <h3 className="mt-3 text-lg font-semibold text-ink">Sampling error</h3>
            <p>
                Our sample mean is an estimate of the population mean. In any given sample, it may be too high or too
                low. We call the difference between the sample mean and the population mean the sampling error.
            </p>
            <p>
                Suppose the population mean is{' '}
                <strong className="rounded bg-gold/20 px-1 text-ink">{populationMean}</strong>. We’ve chosen five
                samples of five observations each. The spread is the same in all five samples.
            </p>
            <p>
                The table below shows why we systematically underestimate the population variance when we use the sample
                mean as a stand-in for the population mean and divide the sum of squares by <Tex>n</Tex>.
            </p>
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
            <div className="overflow-x-auto">
                <table className="w-full text-right text-xs tabular-nums sm:table-fixed sm:text-sm lg:text-base [&_td]:pl-1 [&_td]:whitespace-nowrap">
                    <caption className="sr-only">
                        Five samples of five observations with population mean {populationMean}
                    </caption>
                    <thead>
                        <tr className="border-b border-rule text-ink">
                            <th scope="col" className="w-[31%] py-2 text-left sm:w-[28%]">
                                <span className="hidden sm:inline">Observation</span>
                                <span className="sm:hidden">Sample</span>
                            </th>
                            {samples.map((_, i) => (
                                <th key={i} scope="col">
                                    <span className="max-sm:sr-only">Sample </span>
                                    {i + 1}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {middle.observations.map((_, i) => (
                            <tr key={i}>
                                <th scope="row" className="py-1 text-left font-normal">
                                    <span className="sm:hidden">Draw </span>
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
                                <td key={j} className={sample.error === 0 ? 'font-semibold text-ink' : undefined}>
                                    {sample.sampleMean}
                                </td>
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
                        <tr className="border-t border-rule font-semibold text-ink">
                            <th scope="row" className="py-2 text-left">
                                SS around the population mean ({populationMean})
                            </th>
                            {samples.map((sample, j) => (
                                <td key={j}>{sample.populationSS}</td>
                            ))}
                        </tr>
                        <tr>
                            <th scope="row" className="py-2 text-left font-normal">
                                SS around the sample mean
                            </th>
                            {samples.map((sample, j) => (
                                <td key={j}>{sample.sampleSS}</td>
                            ))}
                        </tr>
                        <tr className="border-t border-rule font-semibold text-ink">
                            <th scope="row" className="py-2 text-left">
                                Underestimate the SS by
                            </th>
                            {samples.map(({ reduction }, j) => (
                                <td key={j} className={reduction ? 'text-bias' : undefined}>
                                    {reduction}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>
            <p>
                {errorSize === 0 ? (
                    <>
                        All five sample means equal the population mean, so the sum of squares stays the same either
                        way.
                    </>
                ) : (
                    <>
                        In Samples 2 and 4, the sample means are off by {errorSize} in opposite directions. Using the
                        sample mean reduces SS by {inner.reduction}. In Samples 1 and 5, the error is three times as
                        large, so SS drops by {outer.reduction}, nine times as much. In Sample 3, the two means agree
                        and SS stays the same.
                    </>
                )}
            </p>
            <p>
                For any given sample, we get the smallest sum of squared deviations when we measure from its own mean.
                Whenever there’s sampling error, that sum is smaller than the one we’d get using the population mean. As
                a consequence, dividing by <Tex>n</Tex> gives us an estimate of the population variance that’s too low
                on average.
            </p>
            <p>
                As it turns out, we can predict exactly how much we’ll underestimate the population variance on average.
                The proportion by which we underestimate it is <Tex>1/n</Tex>. With a sample of five, that’s 20%. With a
                sample of ten, it’s 10%.
            </p>
        </>
    );
}

export function VarianceMath({ state }: Pick<Props, 'state'>) {
    const { populationMean, errorSize } = state;
    const samples = varianceExamples(populationMean, errorSize);

    return (
        <div className="flex max-w-2xl flex-col gap-4 leading-relaxed text-ink-2">
            <h3 className="mt-3 text-lg font-semibold text-ink">How much smaller is the sum of squares?</h3>
            <p>
                Let’s work through the math for samples of five. In our simulation, the population variance is 3. Each
                squared deviation from the population mean averages 3, so the five together average 15.
            </p>
            <p>
                When we use the sample mean, the sum of squares drops by five times the squared sampling error. How much
                do we lose on average?
            </p>
            <p>
                If we square the sampling error and average it across samples, we get the variance of the{' '}
                <Link
                    href="/concepts/sampling-distributions/averages#add-sample-means"
                    className="text-series-1 underline underline-offset-2"
                >
                    sampling distribution of the mean
                </Link>
                . For samples of five, that’s one-fifth of the population variance, or <Tex>3 / 5 = 0.6</Tex>.
            </p>
            <p>
                We multiply by five to get the average decrease in SS. We lose <Tex>5 \times 0.6 = 3</Tex>, exactly one
                population variance.
            </p>
            <p>
                That leaves us with an average sum of squares of <Tex>15 - 3 = 12</Tex>. If we divide by five, we get{' '}
                <Tex>12 / 5 = 2.4</Tex> on average. We’re short by 0.6, or one-fifth of 3. That’s the 20% miss we
                predicted.
            </p>
            <p>
                We used one degree of freedom to estimate the mean, so we have four left. If we divide by four, our
                estimates average <Tex>12 / 4 = 3</Tex>, the population variance.
            </p>
            <VarianceCorrection populationMean={populationMean} samples={samples} />
        </div>
    );
}
