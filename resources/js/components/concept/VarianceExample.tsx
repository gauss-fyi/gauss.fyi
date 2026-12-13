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
                Suppose the population mean is{' '}
                <strong className="rounded bg-gold/20 px-1 text-ink">{populationMean}</strong>. We’ve chosen five
                samples of five observations each. The spread is the same in all five samples.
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
                                Change in SS
                            </th>
                            {samples.map(({ reduction }, j) => (
                                <td key={j} className={reduction ? 'text-bias' : undefined}>
                                    {reduction ? `−${reduction}` : 0}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>
            <h3 className="mt-3 text-lg font-semibold text-ink">The sample mean minimizes the sum of squares</h3>
            <p>
                {errorSize === 0 ? (
                    <>
                        All five sample means equal the population mean, so the sum of squares stays the same either
                        way.
                    </>
                ) : (
                    <>
                        In Samples 2 and 4, the sample means are off by {errorSize} in opposite directions. Using the
                        sample mean reduces SS by {inner.reduction} in both samples. In Samples 1 and 5, the error is
                        three times as large, so SS drops by {outer.reduction}, nine times as much. In Sample 3, the two
                        means agree and SS stays the same.
                    </>
                )}
            </p>
            <p>
                For any given sample, we get the smallest sum of squared deviations when we measure from its own mean.
            </p>
            <p>
                The table shows why we systematically underestimate the population variance when we use the sample mean
                as a stand-in for the population mean and divide by <Tex>n</Tex>.
            </p>
            <h3 className="mt-3 text-lg font-semibold text-ink">The degree of freedom we lost</h3>
            <p>
                {errorSize === 0 ? (
                    <>Suppose we add 1 to every observation in Sample 2. The sample mean also goes up by 1.</>
                ) : (
                    <>
                        If we add {errorSize} to every observation in Sample 2, we get Sample 3. The sample mean also
                        goes up by {errorSize}.
                    </>
                )}{' '}
                Every deviation from the sample mean stays exactly the same.
            </p>
            <p>
                From the deviations alone, we can’t tell how far the whole sample shifted. That’s the one degree of
                freedom we lost. The five deviations sum to zero, so only four are free to vary.
            </p>
            <p>
                Across random samples of five independent observations, the sum of squares around the population mean
                averages <strong>five times the population variance</strong>. Around the sample mean, it averages{' '}
                <strong>four times the population variance</strong>. That’s why we divide by four, or <Tex>n - 1</Tex>{' '}
                in general.
            </p>
            <p>
                We can show why this works with some algebra. If the math doesn’t make it click, we can see the
                correction at work in the simulation below.
            </p>
            <VarianceCorrection populationMean={populationMean} samples={samples} />
        </>
    );
}
