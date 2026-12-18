import { useMemo } from 'react';
import { useUnits } from '@/hooks/useUnits';
import { middleMeanRanges, type parseCatState } from '@/lib/catSampling';
import { measurement } from '@/lib/units';
import { PopulationEditor } from './CatPopulation';
import { CatPrecision, useCatMeans } from './CatPrecision';
import { Walkthrough } from './Walkthrough';

type State = Pick<
    ReturnType<typeof parseCatState>,
    'weights' | 'precisionSize' | 'precisionSeed' | 'precisionDraws' | 'step'
>;
interface Props {
    state: State;
    seed: number;
    update: (changes: Partial<State>) => void;
}

export function ConfidenceIntervalsWalkthrough({ state, seed, update }: Props) {
    const model = useCatMeans(state, seed, state.step === 0, state.precisionDraws);
    const { values, draws } = model;
    const ranges = useMemo(() => (values.length === draws ? middleMeanRanges(values) : []), [values, draws]);
    const distance = measurement(useUnits(), 'km');
    const endpoint = (value?: number) => (value === undefined ? '—' : distance.format(value, 4));
    const [middle68, middle95, middle99] = ranges;
    const steps = [
        {
            anchor: 'sampling-distribution',
            previousAnchor: 'step-1',
            label: 'Sampling distribution',
            title: 'How do we get from the sampling distribution to confidence intervals?',
            figure: null,
            slots: {
                drawCount: draws.toLocaleString('en-US'),
                sampleSize: model.size.toLocaleString('en-US'),
                population: (
                    <PopulationEditor compact weights={state.weights} onChange={(weights) => update({ weights })} />
                ),
                samples: <CatPrecision model={model} update={update} coverage={ranges} />,
                simulatedCoverage: <TrimCounts ranges={ranges} />,
                sd: endpoint(model.simulatedSD),
                tail95: middle95?.tail.toLocaleString('en-US') ?? '—',
                kept95: middle95?.kept.toLocaleString('en-US') ?? '—',
                lower68: endpoint(middle68?.lower),
                upper68: endpoint(middle68?.upper),
                lower95: endpoint(middle95?.lower),
                upper95: endpoint(middle95?.upper),
                lower99: endpoint(middle99?.lower),
                upper99: endpoint(middle99?.upper),
            },
        },
        {
            anchor: 'repeated-samples',
            previousAnchor: 'step-2',
            label: 'Repeated samples',
            title: 'What does 95% confidence mean?',
            figure: null,
        },
        {
            anchor: 'interval-width',
            previousAnchor: 'step-3',
            label: 'Interval width',
            title: 'What makes a confidence interval wider or narrower?',
            figure: null,
        },
    ];
    return <Walkthrough steps={steps} current={state.step} onChange={(step) => update({ step })} />;
}

export function TrimCounts({ ranges }: { ranges: ReturnType<typeof middleMeanRanges> }) {
    return (
        <div className="@container min-w-0 text-ink">
            <table
                aria-label="Sorted sample means"
                className="w-full table-fixed text-center text-xs @min-[22rem]:text-sm"
            >
                <thead className="text-ink-2">
                    <tr>
                        <th scope="col" className="text-left">
                            Middle
                        </th>
                        <th scope="col">
                            Set aside
                            <br />
                            lowest
                        </th>
                        <th scope="col">Keep</th>
                        <th scope="col">
                            Set aside
                            <br />
                            highest
                        </th>
                    </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                    {ranges.map(({ percent, tail, kept }) => (
                        <tr key={percent} className="border-t border-rule">
                            <th scope="row" className="py-2 text-left">
                                {percent}%
                            </th>
                            <td>{tail.toLocaleString('en-US')}</td>
                            <td className="bg-series-1/10 font-semibold text-series-1">
                                {kept.toLocaleString('en-US')}
                            </td>
                            <td>{tail.toLocaleString('en-US')}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
