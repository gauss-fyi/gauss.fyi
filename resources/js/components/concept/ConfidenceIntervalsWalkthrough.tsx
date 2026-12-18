import { useMemo } from 'react';
import { useUnits } from '@/hooks/useUnits';
import { middle95, type parseCatState } from '@/lib/catSampling';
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
    const interval = useMemo(() => (values.length === draws ? middle95(values) : undefined), [values, draws]);
    const distance = measurement(useUnits(), 'km');
    const endpoint = (value?: number) => (value === undefined ? '—' : distance.format(value, 4));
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
                samples: <CatPrecision model={model} update={update} coverage="simulated" interval={interval} />,
                sd: endpoint(interval && model.simulatedSD),
                tail95: interval?.tail.toLocaleString('en-US') ?? '—',
                kept95: interval?.kept.toLocaleString('en-US') ?? '—',
                lower95: endpoint(interval?.lower),
                upper95: endpoint(interval?.upper),
                width: endpoint(interval?.width),
                quarterWidth: endpoint(interval && interval.width / 4),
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
