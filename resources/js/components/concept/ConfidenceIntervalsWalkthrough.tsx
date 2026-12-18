import { useUnits } from '@/hooks/useUnits';
import type { parseCatState } from '@/lib/catSampling';
import { measurement } from '@/lib/units';
import { PopulationEditor } from './CatPopulation';
import { CatPrecision, MeanCoverageTable, useCatPrecision } from './CatPrecision';
import { Walkthrough } from './Walkthrough';

type State = Pick<ReturnType<typeof parseCatState>, 'weights' | 'precisionSize' | 'precisionSeed' | 'step'>;
interface Props {
    state: State;
    seed: number;
    update: (changes: Partial<State>) => void;
}

export function ConfidenceIntervalsWalkthrough({ state, seed, update }: Props) {
    const model = useCatPrecision(state, seed, state.step === 0);
    const distance = measurement(useUnits(), 'km');
    const [one, two, outer] = model.ranges;
    const steps = [
        {
            anchor: 'sampling-distribution',
            previousAnchor: 'step-1',
            label: 'Sampling distribution',
            title: 'How do we get from the sampling distribution to confidence intervals?',
            figure: null,
            slots: {
                sampleSize: model.size.toLocaleString('en-US'),
                population: (
                    <PopulationEditor compact weights={state.weights} onChange={(weights) => update({ weights })} />
                ),
                samples: <CatPrecision model={model} update={update} coverage="SD" fitSamples />,
                simulatedCoverage: <MeanCoverageTable model={model} />,
                normalCoverage: <MeanCoverageTable model={model} normal />,
                sd: model.simulatedSD === undefined ? '—' : distance.format(model.simulatedSD, 4),
                se: distance.format(one.se, 4),
                twoSE: distance.format(two.z * two.se, 4),
                outerSE: distance.format(outer.z * outer.se, 4),
                mean: distance.format(model.moments.mean, 4),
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
