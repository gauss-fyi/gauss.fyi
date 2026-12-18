import type { parseCatState } from '@/lib/catSampling';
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
    const steps = [
        {
            anchor: 'sampling-distribution',
            previousAnchor: 'step-1',
            label: 'Sampling distribution',
            title: 'How do we get from the sampling distribution to confidence intervals?',
            figure: null,
            slots: {
                population: (
                    <PopulationEditor compact weights={state.weights} onChange={(weights) => update({ weights })} />
                ),
                samples: <CatPrecision model={model} update={update} coverage fitSamples />,
                simulatedCoverage: <MeanCoverageTable model={model} />,
                normalCoverage: <MeanCoverageTable model={model} normal />,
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
