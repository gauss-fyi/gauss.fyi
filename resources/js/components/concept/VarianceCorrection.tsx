import { Link } from '@inertiajs/react';

import { Derivation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';
import type { varianceExamples } from '@/lib/freedom';

import { DifferenceInSS, Reduction, SampleDeviation } from './FreedomCalculations';
import { LessonText } from './LessonText';

type Samples = ReturnType<typeof varianceExamples>;

interface Props {
    populationMean: number;
    samples: Samples;
    showSamplingLink?: boolean;
}

export function VarianceCorrection({ populationMean, samples, showSamplingLink }: Props) {
    const second = samples[1];
    const fifth = samples[4];
    const first = fifth.observations[0];
    const residual = first - fifth.sampleMean;

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <LessonText name="variance-correction-let-s-go-back-to">
                Let’s go back to the first table. We kept the spread of the five observations the same in each sample so
                we could see how sampling error affects the sum of squares. Here are Samples 2 and 5 again. The
                population mean is <>{populationMean}</>.
            </LessonText>
            <div className="overflow-x-auto">
                <table data-lesson-slot="twoSamplesTable" className="w-full text-right text-sm tabular-nums">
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
            <LessonText name="variance-correction-for-sample-2-we-get">
                For Sample 2, we get <>{second.populationSS}</> when we calculate SS around the population mean of{' '}
                <>{populationMean}</> and <>{second.sampleSS}</> when we use the sample mean of <>{second.sampleMean}</>
                . The difference between these two numbers is <>{second.reduction}</>:
            </LessonText>
            <DifferenceInSS data-lesson-slot="differenceInSS" second={second} />
            <LessonText name="variance-correction-in-any-sample-the-decrease">
                In any sample, the decrease equals the sample size <Tex>n</Tex> times the squared difference between the
                sample mean <Tex>{String.raw`\bar{x}`}</Tex> and the population mean <Tex>{String.raw`\mu`}</Tex>.
            </LessonText>
            <Derivation
                data-lesson-slot="decreaseInSS"
                lines={[String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`]}
            />
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                    <LessonText name="variance-correction-sample-2" as="h4" className="mb-2 font-semibold text-ink">
                        Sample 2
                    </LessonText>
                    <Reduction data-lesson-slot="sample2Calculation" sample={second} populationMean={populationMean} />
                </div>
                <div className="min-w-0">
                    <LessonText name="variance-correction-sample-5" as="h4" className="mb-2 font-semibold text-ink">
                        Sample 5
                    </LessonText>
                    <Reduction data-lesson-slot="sample5Calculation" sample={fifth} populationMean={populationMean} />
                </div>
            </div>
            <LessonText
                name="variance-correction-the-residual-and-the-sampling"
                as="h4"
                className="mt-3 font-semibold text-ink"
            >
                The residual and the sampling error
            </LessonText>
            <LessonText name="variance-correction-let-s-work-out-where">
                Let’s work out where that formula comes from. Take the first observation in Sample 5, <>{first}</>.
                Let’s do this calculation in two steps.
            </LessonText>
            <ol className="list-decimal space-y-2 pl-6">
                <LessonText name="variance-correction-first-we-subtract-the-sample" as="li">
                    First we subtract the sample mean from the observation. This gives us the residual,{' '}
                    <>
                        <Tex>{String.raw`${first} - ${fifth.sampleMean} = ${residual}`}</Tex>
                    </>
                    .
                </LessonText>
                <LessonText name="variance-correction-then-we-add-the-sampling" as="li">
                    Then we add the sampling error, the difference between the sample mean and the population mean,{' '}
                    <>
                        <Tex>{String.raw`${fifth.sampleMean} - ${populationMean} = ${fifth.error}`}</Tex>
                    </>
                    .
                </LessonText>
            </ol>
            <SampleDeviation data-lesson-slot="sample5Deviation" fifth={fifth} populationMean={populationMean} />
            <LessonText name="variance-correction-for-any-observation-we-can">
                For any observation <Tex>x_i</Tex>, we can do the same thing. We subtract the sample mean and add it
                right back, so the difference stays the same.
            </LessonText>
            <Derivation
                data-lesson-slot="deviationIdentity"
                lines={[
                    String.raw`x_i - \mu &= x_i - \bar{x} + \bar{x} - \mu`,
                    String.raw`&= (x_i - \bar{x}) + (\bar{x} - \mu)`,
                ]}
            />
            <LessonText name="variance-correction-to-keep-the-next-few">
                To keep the next few lines short, we’ll write <Tex>r_i</Tex> for the residual{' '}
                <Tex>{String.raw`(x_i - \bar{x})`}</Tex> and <Tex>e</Tex> for the sampling error{' '}
                <Tex>{String.raw`(\bar{x} - \mu)`}</Tex>. Each observation has its own residual, while all the
                observations in a sample share the same sampling error.
            </LessonText>
            <Derivation
                data-lesson-slot="residualAndError"
                lines={[
                    String.raw`r_i &= x_i - \bar{x}`,
                    String.raw`e &= \bar{x} - \mu`,
                    String.raw`x_i - \mu &= r_i + e`,
                ]}
            />

            <LessonText name="variance-correction-squaring-both-sides" as="h4" className="mt-3 font-semibold text-ink">
                Squaring both sides
            </LessonText>
            <LessonText name="variance-correction-we-multiply-each-side-by">
                We multiply each side by itself. On the right, we multiply each term in the first pair of parentheses by
                each term in the second pair.
            </LessonText>
            <Derivation
                data-lesson-slot="squareBothSides"
                lines={[
                    String.raw`(x_i-\mu)^2 &= (r_i+e)^2`,
                    String.raw`&= (r_i+e)(r_i+e)`,
                    String.raw`&= r_i(r_i+e) + e(r_i+e)`,
                    String.raw`&= r_i r_i + r_i e + e r_i + e e`,
                    String.raw`&= r_i^2 + r_i e + r_i e + e^2`,
                    String.raw`&= r_i^2 + 2r_i e + e^2`,
                ]}
            />
            <LessonText
                name="variance-correction-adding-up-the-squared-deviations"
                as="h4"
                className="mt-3 font-semibold text-ink"
            >
                Adding up the squared deviations
            </LessonText>
            <LessonText name="variance-correction-now-we-add-up-the">
                Now we add up the results for all <Tex>n</Tex> observations. The symbol <Tex>{String.raw`\sum`}</Tex>{' '}
                means we add the term that follows it once for each observation. We can add the three terms separately.
            </LessonText>
            <Derivation
                data-lesson-slot="sumTerms"
                lines={[
                    String.raw`\sum (x_i-\mu)^2 &= \sum (r_i^2 + 2r_i e + e^2)`,
                    String.raw`&= \sum r_i^2 + \sum 2r_i e + \sum e^2`,
                ]}
            />
            <LessonText name="variance-correction-each-residual-is-a-deviation">
                <strong>First term.</strong> Each residual is a deviation from the sample mean. Squaring the residuals
                and adding them gives us the sum of squares around the sample mean.
            </LessonText>
            <Derivation data-lesson-slot="firstTerm" lines={[String.raw`\sum r_i^2 &= \sum (x_i-\bar{x})^2`]} />
            <LessonText name="variance-correction-we-multiply-every-residual-by">
                <strong>Second term.</strong> We multiply every residual by the same number, <Tex>2e</Tex>. We can add
                the residuals first and multiply the total by <Tex>2e</Tex>.
            </LessonText>
            <Derivation
                data-lesson-slot="secondTerm"
                lines={[
                    String.raw`\sum 2r_i e &= 2er_1 + 2er_2 + \cdots + 2er_n`,
                    String.raw`&= 2e(r_1 + r_2 + \cdots + r_n)`,
                    String.raw`&= 2e\sum r_i`,
                ]}
            />
            <LessonText name="variance-correction-the-residuals-add-up-to">
                The residuals add up to zero. In Sample 5, we get
            </LessonText>
            <Derivation
                data-lesson-slot="sumOfResiduals"
                lines={[
                    String.raw`\sum r_i &= -1 - 0.5 + 0 + 0.5 + 1`,
                    String.raw`&= 0`,
                    String.raw`2e\sum r_i &= 2e \times 0`,
                    String.raw`&= 0`,
                ]}
            />
            <LessonText name="variance-correction-each-observation-contributes-the-same">
                <strong>Third term.</strong> Each observation contributes the same squared sampling error. We add it{' '}
                <Tex>n</Tex> times.
            </LessonText>
            <Derivation
                data-lesson-slot="thirdTerm"
                lines={[
                    String.raw`\sum e^2 &= \underbrace{e^2 + e^2 + \cdots + e^2}_{n\text{ terms}}`,
                    String.raw`&= ne^2`,
                    String.raw`&= n(\bar{x}-\mu)^2`,
                ]}
            />
            <LessonText name="variance-correction-we-can-now-put-the">
                We can now put the three terms back together and subtract the sum of squared residuals from both sides.
            </LessonText>
            <Derivation
                data-lesson-slot="combineTerms"
                lines={[
                    String.raw`\sum(x_i-\mu)^2 &= \sum r_i^2 + 0 + ne^2`,
                    String.raw`\sum(x_i-\mu)^2 - \sum r_i^2 &= \sum r_i^2 - \sum r_i^2 + ne^2`,
                    String.raw`&= 0 + ne^2`,
                    String.raw`&= ne^2`,
                    String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`,
                ]}
            />

            <LessonText name="variance-correction-the-sampling-error-tells-us">
                The sampling error <Tex>e</Tex> tells us how far the sample mean lies above or below the population
                mean. The decrease in SS is <Tex>ne^2</Tex>, so errors of the same size in either direction reduce SS by
                the same amount.
            </LessonText>

            <LessonText name="variance-correction-the-1-in" as="h4" className="mt-3 font-semibold text-ink">
                The 1 in <Tex>n-1</Tex>
            </LessonText>
            <LessonText name="variance-correction-remember-why-we-lost-one">
                Remember why we lost one degree of freedom. When we subtract the sample mean, the deviations have to add
                up to zero. We still square all <Tex>n</Tex> deviations, but only <Tex>n-1</Tex> are free to vary.
            </LessonText>
            <LessonText name="variance-correction-what-does-that-one-degree">
                What does that one degree of freedom mean for the sum of squares? When we measure deviations from the
                population mean, each observation contributes <Tex>{String.raw`\sigma^2`}</Tex> to the sum of squares on
                average. With <Tex>n</Tex> observations, that gives us <Tex>{String.raw`n\sigma^2`}</Tex>.
            </LessonText>
            <LessonText name="variance-correction-we-ll-show-that-when">
                We’ll show that when we use the sample mean, we lose exactly one observation’s average contribution. On
                average, the sum of squares contains{' '}
                <strong>one population variance for each degree of freedom we have left</strong>.
            </LessonText>

            <LessonText
                name="variance-correction-the-average-decrease-across-many"
                as="h4"
                className="mt-3 font-semibold text-ink"
            >
                The average decrease across many samples
            </LessonText>
            <LessonText name="variance-correction-so-far-we-ve-calculated">
                So far we’ve calculated how much SS decreases in <strong>one sample</strong>. Let’s see how much it
                decreases <strong>on average</strong>. We’ll take repeated random samples of <Tex>n</Tex> independent
                observations from the same population.
            </LessonText>
            <LessonText name="variance-correction-we-used-and-for-the">
                We used <Tex>x_i</Tex> and <Tex>{String.raw`\bar{x}`}</Tex> for the values we saw in one sample. We’ll
                use capital letters <Tex>X_i</Tex> and <Tex>{String.raw`\bar X`}</Tex> for the observations and the mean
                that vary from sample to sample.
            </LessonText>
            <LessonText name="variance-correction-the-average-of-the-sample">
                The average of the sample means is the population mean across all samples. Their average squared
                distance from <Tex>{String.raw`\mu`}</Tex> is the variance of the{' '}
                <>
                    {showSamplingLink ? (
                        <Link
                            href="/concepts/sampling-distributions/averages#add-sample-means"
                            className="text-series-1 underline underline-offset-2"
                        >
                            sampling distribution of the mean
                        </Link>
                    ) : (
                        'sampling distribution of the mean'
                    )}
                </>
                . That’s exactly the average of <Tex>e^2</Tex> we need.
            </LessonText>
            <Derivation
                data-lesson-slot="meanSquaredError"
                lines={[
                    String.raw`\text{Average of }e^2 &= \text{Average of }(\bar{X}-\mu)^2`,
                    String.raw`&= \operatorname{Var}(\bar X)`,
                ]}
            />
            <LessonText name="variance-correction-we-draw-each-observation-from">
                We draw each observation <Tex>X_i</Tex> from the same population, so each <Tex>X_i</Tex> has the
                population variance, <Tex>{String.raw`\sigma^2`}</Tex>. Because the observations are independent, the
                variance of their sum is the sum of their variances.
            </LessonText>
            <Derivation
                data-lesson-slot="varianceOfSum"
                lines={[
                    String.raw`\operatorname{Var}(X_1+\cdots+X_n) &= \operatorname{Var}(X_1)+\cdots+\operatorname{Var}(X_n)`,
                    String.raw`&= \sigma^2 + \cdots + \sigma^2`,
                    String.raw`&= n\sigma^2`,
                ]}
            />
            <LessonText name="variance-correction-what-happens-to-the-variance">
                What happens to the variance when we divide the sum by <Tex>n</Tex> to get the sample mean?
            </LessonText>
            <LessonText name="variance-correction-suppose-we-draw-samples-of">
                Suppose we draw samples of five from a population with a mean of <>{populationMean}</>. On average, the
                five observations add up to <>{5 * populationMean}</>. In one sample, they add up to{' '}
                <>{5 * populationMean + 10}</>, which is 10 more than we expected.
            </LessonText>
            <LessonText name="variance-correction-our-sample-mean-is-so">
                Our sample mean is{' '}
                <>
                    <Tex>{`${5 * populationMean + 10} / 5 = ${populationMean + 2}`}</Tex>
                </>
                . So while the sum is 10 above its expected value, the sample mean is 2 above the population mean.
            </LessonText>
            <LessonText name="variance-correction-to-calculate-variance-we-square">
                To calculate variance, we square those differences. For the sum, we get <Tex>10^2 = 100</Tex>. For the
                mean, we get <Tex>2^2 = 4</Tex>. Dividing the difference by 5 divides the squared difference by{' '}
                <Tex>5^2 = 25</Tex>.
            </LessonText>
            <LessonText name="variance-correction-in-general-if-the-sum">
                In general, if the sum differs from its expected value by <Tex>d</Tex>, the sample mean differs from the
                population mean by <Tex>d/n</Tex>. When we square that difference, we get
            </LessonText>
            <Derivation
                data-lesson-slot="squaredDifference"
                lines={[
                    String.raw`\left(\frac{d}{n}\right)^2 &= \frac{d}{n}\times\frac{d}{n}`,
                    String.raw`&= \frac{d\times d}{n\times n}`,
                    String.raw`&= \frac{d^2}{n^2}`,
                ]}
            />
            <LessonText name="variance-correction-variance-is-the-average-of">
                Variance is the average of those squared distances. So we divide the variance of the sum by{' '}
                <Tex>n^2</Tex> as well.
            </LessonText>
            <Derivation
                data-lesson-slot="varianceOfMean"
                lines={[
                    String.raw`\bar X &= \frac{X_1 + \cdots + X_n}{n}`,
                    String.raw`\operatorname{Var}(\bar X) &= \operatorname{Var}\left(\frac{X_1+\cdots+X_n}{n}\right)`,
                    String.raw`&= \frac{\operatorname{Var}(X_1+\cdots+X_n)}{n^2}`,
                    String.raw`&= \frac{n\sigma^2}{n^2}`,
                    String.raw`&= \frac{n\sigma^2}{n \times n}`,
                    String.raw`&= \frac{\sigma^2}{n}`,
                ]}
            />
            <LessonText name="variance-correction-the-decrease-in-ss-for">
                The decrease in SS for one sample is <Tex>n e^2</Tex>. The sample size stays the same across samples, so
                we can average the squared errors first and then multiply by <Tex>n</Tex>.
            </LessonText>
            <Derivation
                data-lesson-slot="averageDecrease"
                lines={[
                    String.raw`\text{Average decrease} &= n \times \text{average of }e^2`,
                    String.raw`&= n \times \frac{\sigma^2}{n}`,
                    String.raw`&= \frac{n}{n} \times \sigma^2`,
                    String.raw`&= 1 \times \sigma^2`,
                    String.raw`&= \sigma^2`,
                ]}
            />
            <LessonText name="variance-correction-this-is-why-when-we">
                This is why, when we use the sample mean in place of the population mean, on average we underestimate
                the sum of squares by exactly one population variance.
            </LessonText>
            <LessonText name="variance-correction-we-can-now-subtract-that">
                We can now subtract that loss from the average sum of squares around the population mean.
            </LessonText>
            <Derivation
                data-lesson-slot="averageSS"
                lines={[
                    String.raw`\text{Average SS around }\bar{x} &= n\sigma^2 - \sigma^2`,
                    String.raw`&= n \times \sigma^2 - 1 \times \sigma^2`,
                    String.raw`&= (n-1)\times\sigma^2`,
                ]}
            />
            <LessonText name="variance-correction-if-we-divide-by-we">
                If we divide by <Tex>n</Tex>, we spread that loss over <Tex>n</Tex> observations. Our estimate falls
                short by <Tex>1/n</Tex> of the population variance on average.
            </LessonText>
            <LessonText name="variance-correction-if-we-divide-by-the">
                If we divide by the <Tex>n-1</Tex> degrees of freedom we have left, our estimates average the population
                variance, <Tex>{String.raw`\sigma^2`}</Tex>.
            </LessonText>
            <Derivation
                data-lesson-slot="unbiasedVariance"
                lines={[
                    String.raw`\text{Average of }s^2 &= \frac{\text{Average SS around }\bar{x}}{n-1}`,
                    String.raw`&= \frac{(n-1)\sigma^2}{n-1}`,
                    String.raw`&= \frac{n-1}{n-1}\times\sigma^2`,
                    String.raw`&= 1\times\sigma^2`,
                    String.raw`&= \sigma^2`,
                ]}
            />
        </div>
    );
}
