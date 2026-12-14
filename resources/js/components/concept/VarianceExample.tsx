import { NumberControl } from '@/components/controls/NumberControl';
import { type FreedomState, varianceExamples } from '@/lib/freedom';

import { LessonText } from './LessonText';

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

export function varianceExampleSlots({ state, update }: Props) {
    const { populationMean, errorSize } = state;
    const samples = varianceExamples(populationMean, errorSize);
    const [outer, inner, middle] = samples;
    return {
        populationMean: <strong className="rounded bg-gold/20 px-1 text-ink">{populationMean}</strong>,
        samplingErrorTable: (
            <div className="flex max-w-2xl flex-col gap-4">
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
            </div>
        ),
        errorComparison:
            errorSize === 0 ? (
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
            ),
    };
}
