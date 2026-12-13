import { Link } from '@inertiajs/react';

import { Derivation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';
import type { varianceExamples } from '@/lib/freedom';

type Samples = ReturnType<typeof varianceExamples>;

interface Props {
    populationMean: number;
    samples: Samples;
}

function Reduction({ sample, populationMean }: { sample: Samples[number]; populationMean: number }) {
    const { sampleMean, error, observations, reduction } = sample;
    const n = observations.length;
    return (
        <Derivation
            compact
            lines={[
                String.raw`\text{Decrease in SS} &= ${n} \times (${sampleMean} - ${populationMean})^2`,
                String.raw`&= ${n} \times (${error})^2`,
                String.raw`&= ${n} \times ${error ** 2}`,
                String.raw`&= ${reduction}`,
            ]}
        />
    );
}

export function VarianceCorrection({ populationMean, samples }: Props) {
    const second = samples[1];
    const fifth = samples[4];
    const first = fifth.observations[0];
    const residual = first - fifth.sampleMean;

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p>
                Let’s go back to the first table. We kept the spread of the five observations the same in each sample so
                we could see how sampling error affects the sum of squares. Here are Samples 2 and 5 again. The
                population mean is {populationMean}.
            </p>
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
            <p>
                For Sample 2, we get {second.populationSS} when we calculate SS around the population mean of{' '}
                {populationMean} and {second.sampleSS} when we use the sample mean of {second.sampleMean}. The
                difference between these two numbers is {second.reduction}:
            </p>
            <Derivation lines={[String.raw`${second.populationSS} - ${second.sampleSS} &= ${second.reduction}`]} />
            <p>
                In any sample, the decrease equals the sample size <Tex>n</Tex> times the squared difference between the
                sample mean <Tex>{String.raw`\bar{x}`}</Tex> and the population mean <Tex>{String.raw`\mu`}</Tex>.
            </p>
            <Derivation lines={[String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`]} />
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                    <h4 className="mb-2 font-semibold text-ink">Sample 2</h4>
                    <Reduction sample={second} populationMean={populationMean} />
                </div>
                <div className="min-w-0">
                    <h4 className="mb-2 font-semibold text-ink">Sample 5</h4>
                    <Reduction sample={fifth} populationMean={populationMean} />
                </div>
            </div>
            <h4 className="mt-3 font-semibold text-ink">The residual and the sampling error</h4>
            <p>
                Let’s work out where that formula comes from. Take the first observation in Sample 5, {first}. Let’s do
                this calculation in two steps.
            </p>
            <ol className="list-decimal space-y-2 pl-6">
                <li>
                    First we subtract the sample mean from the observation. This gives us the residual,{' '}
                    <Tex>{String.raw`${first} - ${fifth.sampleMean} = ${residual}`}</Tex>.
                </li>
                <li>
                    Then we add the sampling error, the difference between the sample mean and the population mean,{' '}
                    <Tex>{String.raw`${fifth.sampleMean} - ${populationMean} = ${fifth.error}`}</Tex>.
                </li>
            </ol>
            <Derivation
                lines={[
                    String.raw`${first} - ${populationMean} &= (${first} - ${fifth.sampleMean}) + (${fifth.sampleMean} - ${populationMean})`,
                    String.raw`&= (${residual}) + (${fifth.error})`,
                    String.raw`&= ${first - populationMean}`,
                ]}
            />
            <p>
                For any observation <Tex>x_i</Tex>, we can do the same thing. We subtract the sample mean and add it
                right back, so the difference stays the same.
            </p>
            <Derivation
                lines={[
                    String.raw`x_i - \mu &= x_i - \bar{x} + \bar{x} - \mu`,
                    String.raw`&= (x_i - \bar{x}) + (\bar{x} - \mu)`,
                ]}
            />
            <p>
                To keep the next few lines short, we’ll write <Tex>r_i</Tex> for the residual{' '}
                <Tex>{String.raw`(x_i - \bar{x})`}</Tex> and <Tex>e</Tex> for the sampling error{' '}
                <Tex>{String.raw`(\bar{x} - \mu)`}</Tex>. Each observation has its own residual, while all the
                observations in a sample share the same sampling error.
            </p>
            <Derivation
                lines={[
                    String.raw`r_i &= x_i - \bar{x}`,
                    String.raw`e &= \bar{x} - \mu`,
                    String.raw`x_i - \mu &= r_i + e`,
                ]}
            />

            <h4 className="mt-3 font-semibold text-ink">Squaring both sides</h4>
            <p>
                We multiply each side by itself. On the right, we multiply each term in the first pair of parentheses by
                each term in the second pair.
            </p>
            <Derivation
                lines={[
                    String.raw`(x_i-\mu)^2 &= (r_i+e)^2`,
                    String.raw`&= (r_i+e)(r_i+e)`,
                    String.raw`&= r_i(r_i+e) + e(r_i+e)`,
                    String.raw`&= r_i r_i + r_i e + e r_i + e e`,
                    String.raw`&= r_i^2 + r_i e + r_i e + e^2`,
                    String.raw`&= r_i^2 + 2r_i e + e^2`,
                ]}
            />
            <h4 className="mt-3 font-semibold text-ink">Adding up the squared deviations</h4>
            <p>
                Now we add up the results for all <Tex>n</Tex> observations. The symbol <Tex>{String.raw`\sum`}</Tex>{' '}
                means we add the term that follows it once for each observation. We can add the three terms separately.
            </p>
            <Derivation
                lines={[
                    String.raw`\sum (x_i-\mu)^2 &= \sum (r_i^2 + 2r_i e + e^2)`,
                    String.raw`&= \sum r_i^2 + \sum 2r_i e + \sum e^2`,
                ]}
            />
            <p>
                <strong>First term.</strong> Each residual is a deviation from the sample mean. Squaring the residuals
                and adding them gives us the sum of squares around the sample mean.
            </p>
            <Derivation lines={[String.raw`\sum r_i^2 &= \sum (x_i-\bar{x})^2`]} />
            <p>
                <strong>Second term.</strong> We multiply every residual by the same number, <Tex>2e</Tex>. We can add
                the residuals first and multiply the total by <Tex>2e</Tex>.
            </p>
            <Derivation
                lines={[
                    String.raw`\sum 2r_i e &= 2er_1 + 2er_2 + \cdots + 2er_n`,
                    String.raw`&= 2e(r_1 + r_2 + \cdots + r_n)`,
                    String.raw`&= 2e\sum r_i`,
                ]}
            />
            <p>The residuals add up to zero. In Sample 5, we get</p>
            <Derivation
                lines={[
                    String.raw`\sum r_i &= -1 - 0.5 + 0 + 0.5 + 1`,
                    String.raw`&= 0`,
                    String.raw`2e\sum r_i &= 2e \times 0`,
                    String.raw`&= 0`,
                ]}
            />
            <p>
                <strong>Third term.</strong> Each observation contributes the same squared sampling error. We add it{' '}
                <Tex>n</Tex> times.
            </p>
            <Derivation
                lines={[
                    String.raw`\sum e^2 &= \underbrace{e^2 + e^2 + \cdots + e^2}_{n\text{ terms}}`,
                    String.raw`&= ne^2`,
                    String.raw`&= n(\bar{x}-\mu)^2`,
                ]}
            />
            <p>
                We can now put the three terms back together and subtract the sum of squared residuals from both sides.
            </p>
            <Derivation
                lines={[
                    String.raw`\sum(x_i-\mu)^2 &= \sum r_i^2 + 0 + ne^2`,
                    String.raw`\sum(x_i-\mu)^2 - \sum r_i^2 &= \sum r_i^2 - \sum r_i^2 + ne^2`,
                    String.raw`&= 0 + ne^2`,
                    String.raw`&= ne^2`,
                    String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`,
                ]}
            />

            <p>
                The sampling error <Tex>e</Tex> tells us how far the sample mean lies above or below the population
                mean. The decrease in SS is <Tex>ne^2</Tex>, so errors of the same size in either direction reduce SS by
                the same amount.
            </p>

            <h4 className="mt-3 font-semibold text-ink">The average decrease across many samples</h4>
            <p>
                So far we’ve calculated how much SS decreases in <strong>one sample</strong>. To understand the bias, we
                need to know how much it decreases <strong>on average</strong>. We’ll take repeated random samples of{' '}
                <Tex>n</Tex> independent observations from the same population.
            </p>
            <p>
                We used <Tex>x_i</Tex> and <Tex>{String.raw`\bar{x}`}</Tex> for the values we saw in one sample. We’ll
                use capital letters <Tex>X_i</Tex> and <Tex>{String.raw`\bar X`}</Tex> for the observations and the mean
                that vary from sample to sample.
            </p>
            <p>
                Across all possible samples, the average of the sample means is the population mean{' '}
                <Tex>{String.raw`\mu`}</Tex>. Their average squared distance from <Tex>{String.raw`\mu`}</Tex> is the
                variance of the{' '}
                <Link
                    href="/concepts/sampling-distributions/averages#add-sample-means"
                    className="text-series-1 underline underline-offset-2"
                >
                    sampling distribution of the mean
                </Link>
                . That’s exactly the average of <Tex>e^2</Tex> we need.
            </p>
            <Derivation
                lines={[
                    String.raw`\text{Average of }e^2 &= \text{Average of }(\bar{X}-\mu)^2`,
                    String.raw`&= \operatorname{Var}(\bar X)`,
                ]}
            />
            <p>
                We draw each observation <Tex>X_i</Tex> from the same population, so each <Tex>X_i</Tex> has the
                population variance, <Tex>{String.raw`\sigma^2`}</Tex>. Because the observations are independent, the
                variance of their sum is the sum of their variances.
            </p>
            <Derivation
                lines={[
                    String.raw`\operatorname{Var}(X_1+\cdots+X_n) &= \operatorname{Var}(X_1)+\cdots+\operatorname{Var}(X_n)`,
                    String.raw`&= \sigma^2 + \cdots + \sigma^2`,
                    String.raw`&= n\sigma^2`,
                ]}
            />
            <p>
                What happens to the variance when we divide the sum by <Tex>n</Tex> to get the sample mean?
            </p>
            <p>
                Suppose we draw samples of five from a population with a mean of {populationMean}. On average, the five
                observations add up to {5 * populationMean}. In one sample, they add up to {5 * populationMean + 10},
                which is 10 more than we expected.
            </p>
            <p>
                Our sample mean is <Tex>{`${5 * populationMean + 10} / 5 = ${populationMean + 2}`}</Tex>. So while the
                sum is 10 above its expected value, the sample mean is 2 above the population mean.
            </p>
            <p>
                To calculate variance, we square those differences. For the sum, we get <Tex>10^2 = 100</Tex>. For the
                mean, we get <Tex>2^2 = 4</Tex>. Dividing the difference by 5 divides the squared difference by{' '}
                <Tex>5^2 = 25</Tex>.
            </p>
            <p>
                In general, if the sum differs from its expected value by <Tex>d</Tex>, the sample mean differs from the
                population mean by <Tex>d/n</Tex>. When we square that difference, we get
            </p>
            <Derivation
                lines={[
                    String.raw`\left(\frac{d}{n}\right)^2 &= \frac{d}{n}\times\frac{d}{n}`,
                    String.raw`&= \frac{d\times d}{n\times n}`,
                    String.raw`&= \frac{d^2}{n^2}`,
                ]}
            />
            <p>
                Variance is the average of those squared distances. So we divide the variance of the sum by{' '}
                <Tex>n^2</Tex> as well.
            </p>
            <Derivation
                lines={[
                    String.raw`\bar X &= \frac{X_1 + \cdots + X_n}{n}`,
                    String.raw`\operatorname{Var}(\bar X) &= \operatorname{Var}\left(\frac{X_1+\cdots+X_n}{n}\right)`,
                    String.raw`&= \frac{\operatorname{Var}(X_1+\cdots+X_n)}{n^2}`,
                    String.raw`&= \frac{n\sigma^2}{n^2}`,
                    String.raw`&= \frac{n\sigma^2}{n \times n}`,
                    String.raw`&= \frac{\sigma^2}{n}`,
                ]}
            />
            <p>
                The decrease in SS for one sample is <Tex>n e^2</Tex>. The sample size stays the same across samples, so
                we can average the squared errors first and then multiply by <Tex>n</Tex>.
            </p>
            <Derivation
                lines={[
                    String.raw`\text{Average decrease} &= n \times \text{average of }e^2`,
                    String.raw`&= n \times \frac{\sigma^2}{n}`,
                    String.raw`&= \frac{n}{n} \times \sigma^2`,
                    String.raw`&= 1 \times \sigma^2`,
                    String.raw`&= \sigma^2`,
                ]}
            />
            <p>
                This is why, when we use the sample mean in place of the population mean, on average we underestimate
                the sum of squares by exactly one population variance.
            </p>
            <h4 className="mt-3 font-semibold text-ink">
                The 1 in <Tex>n-1</Tex>
            </h4>
            <p>
                By definition, each squared deviation from the population mean averages{' '}
                <Tex>{String.raw`\sigma^2`}</Tex>. With five observations, the sum averages five times the population
                variance.
            </p>
            <p>In our simulation, the population variance is 3. Let’s work out the averages for samples of five.</p>
            <Derivation
                lines={[
                    String.raw`\text{Average SS around }\mu &= 5 \times 3`,
                    String.raw`&= 15`,
                    String.raw`\text{Average decrease} &= 5 \times \frac{3}{5}`,
                    String.raw`&= 5 \times 0.6`,
                    String.raw`&= 3`,
                    String.raw`\text{Average SS around }\bar{x} &= 15 - 3`,
                    String.raw`&= 12`,
                ]}
            />
            <p>We want our variance estimates to average 3. What do we have to divide 12 by to get 3?</p>
            <Derivation lines={[String.raw`12 \div 5 &= 2.4`, String.raw`12 \div 4 &= 3`]} />
            <p>
                We still have five observations. The sum of squares around the sample mean averages{' '}
                <strong>four times the population variance</strong>. That’s why we divide by four.
            </p>
            <p>
                The same reasoning works for any sample size <Tex>n</Tex> greater than one. We subtract the average
                decrease from the average sum of squares around the population mean.
            </p>
            <Derivation
                lines={[
                    String.raw`\text{Average SS around }\bar{x} &= n\sigma^2 - \sigma^2`,
                    String.raw`&= n \times \sigma^2 - 1 \times \sigma^2`,
                    String.raw`&= (n-1)\times\sigma^2`,
                ]}
            />
            <p>
                We started with <Tex>n</Tex> times the population variance and lost one population variance on average.
                If we divide by <Tex>n</Tex>, we spread that loss over <Tex>n</Tex> observations. Our estimate falls
                short by <Tex>1/n</Tex> of the population variance on average.
            </p>
            <p>
                The sum of squares averages <Tex>n-1</Tex> times the population variance. To get back to{' '}
                <Tex>{String.raw`\sigma^2`}</Tex>, we divide by that same factor, <Tex>n-1</Tex>.
            </p>
            <Derivation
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
