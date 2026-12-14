import { usePage } from '@inertiajs/react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { type FreedomState, varianceExamples } from '@/lib/freedom';

import { LessonText } from './LessonText';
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
            <LessonText name="variance-example-when-working-with-sample-data">
                When working with sample data, we often want to do more than estimate a population mean. We also want to
                quantify the uncertainty in our estimate, whether it’s a sample mean, a regression coefficient, or some
                other statistic.
            </LessonText>
            <LessonText name="variance-example-to-construct-a-confidence-interval">
                To construct a confidence interval, for example, we typically use the standard deviation of the sampling
                distribution of our statistic, often just called the <strong>standard error</strong>.
            </LessonText>
            <LessonText name="variance-example-for-a-sample-mean-we">
                For a sample mean, we estimate the standard error as
            </LessonText>
            <Tex
                display
                data-lesson-slot="standardError"
            >{String.raw`\widehat{\mathrm{SE}}(\bar{x}) = \frac{s}{\sqrt{n}}`}</Tex>
            <LessonText name="variance-example-as-you-can-see-this">
                As you can see, this calculation depends on the sample standard deviation.{' '}
                <strong>Standard deviations are foundational to much of statistical inference.</strong>
            </LessonText>
            <LessonText name="variance-example-to-calculate-the-sample-standard">
                To calculate the sample standard deviation, we first calculate the sample mean and then the residuals,
                or deviations of each observation from that mean.
            </LessonText>
            <LessonText name="variance-example-when-we-use-a-sample">
                When we use a sample mean to calculate residuals, we burn one degree of freedom in the data. As a
                consequence, if we divide the sum of the squared residuals (SS) by <Tex>n</Tex>, we underestimate the
                population variance on average.
            </LessonText>
            <LessonText name="variance-example-why">Why?</LessonText>
            <LessonText name="variance-example-sampling-error" as="h3" className="mt-3 text-lg font-semibold text-ink">
                Sampling error
            </LessonText>
            <LessonText name="variance-example-our-sample-mean-is-an">
                Our sample mean is an estimate of the population mean. In any given sample, it may be too high or too
                low. We call the difference between the sample mean and the population mean the sampling error.
            </LessonText>
            <LessonText name="variance-example-suppose-the-population-mean-is">
                Suppose the population mean is{' '}
                <>
                    <strong className="rounded bg-gold/20 px-1 text-ink">{populationMean}</strong>
                </>
                . We’ve chosen five samples of five observations each. The spread is the same in all five samples.
            </LessonText>
            <LessonText name="variance-example-the-table-below-shows-why">
                The table below shows why we systematically underestimate the population variance when we use the sample
                mean as a stand-in for the population mean and divide the sum of squares by <Tex>n</Tex>.
            </LessonText>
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
                <table
                    data-lesson-slot="samplingErrorTable"
                    className="w-full text-right text-xs tabular-nums sm:table-fixed sm:text-sm lg:text-base [&_td]:pl-1 [&_td]:whitespace-nowrap"
                >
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
                                SS underestimated by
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
            {errorSize === 0 ? (
                <LessonText name="variance-example-all-five-sample-means-equal">
                    All five sample means equal the population mean, so the sum of squares stays the same either way.
                </LessonText>
            ) : (
                <LessonText name="variance-example-in-samples-2-and-4">
                    In Samples 2 and 4, the sample means are off by <>{errorSize}</> in opposite directions. Using the
                    sample mean reduces SS by <>{inner.reduction}</>. In Samples 1 and 5, the error is three times as
                    large, so SS drops by <>{outer.reduction}</>, nine times as much. In Sample 3, the two means agree
                    and SS stays the same.
                </LessonText>
            )}
            <LessonText name="variance-example-for-any-given-sample-we">
                For any given sample, we get the smallest sum of squared deviations when we measure from its own mean.
                Whenever there’s sampling error, that sum is smaller than the one we’d get using the population mean. As
                a consequence, dividing by <Tex>n</Tex> gives us an estimate of the population variance that’s too low
                on average.
            </LessonText>
            <LessonText name="variance-example-in-fact-we-ll-underestimate">
                In fact, we’ll underestimate the population variance by <Tex>1/n</Tex> on average. With a sample of
                five, that’s 20%. With a sample of ten, it’s 10%.
            </LessonText>
        </>
    );
}

export function VarianceMath({ state }: Pick<Props, 'state'>) {
    const { topics } = usePage<{ topics: { slug: string }[] }>().props;
    const { populationMean, errorSize } = state;
    const samples = varianceExamples(populationMean, errorSize);

    return (
        <div className="flex max-w-2xl flex-col gap-4 leading-relaxed text-ink-2">
            <LessonText
                name="variance-example-why-exactly-does-dividing-by"
                as="h3"
                className="mt-3 text-lg font-semibold text-ink"
            >
                Why exactly does dividing by the degrees of freedom remove the bias?
            </LessonText>
            <LessonText name="variance-example-when-we-measure-deviations-from">
                When we measure deviations from the population mean, the average contribution of one observation to the
                sum of squares is the population variance.
            </LessonText>
            <LessonText name="variance-example-below-we-ll-show-that">
                Below we’ll show that using the sample mean reduces the sum of squares by{' '}
                <strong>exactly that amount on average</strong>. With <Tex>n</Tex> independent observations, we
                therefore expect the sum to be <Tex>n - 1</Tex> times the population variance. That’s why we divide by{' '}
                <Tex>n - 1</Tex>.
            </LessonText>
            <VarianceCorrection
                populationMean={populationMean}
                samples={samples}
                showSamplingLink={topics.some((topic) => topic.slug === 'sampling-distributions')}
            />
        </div>
    );
}
