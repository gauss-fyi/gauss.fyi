import { useMemo, useState } from 'react';
import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { DiscreteProbability } from '@/components/viz/DiscreteProbability';
import { SimulationTable } from '@/components/viz/SimulationTable';
import { percent } from '@/lib/probability';
import { seeded } from '@/lib/spread';
import { type DiscreteModel, type Mass, drawCount, massGrid, moments } from '@/lib/discreteDistribution';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

type Kind = DiscreteModel['kind'];
const settings = {
    binomial: {
        title: 'The number of successes in a fixed number of trials',
        axis: 'Number of successes',
        model: { kind: 'binomial', n: 10, p: 0.6 },
        k: 6,
    },
    poisson: {
        title: 'The number of events in a fixed interval',
        axis: 'Number of events',
        model: { kind: 'poisson', lambda: 4 },
        k: 4,
    },
    geometric: {
        title: 'The number of trials until the first success',
        axis: 'Number of trials',
        model: { kind: 'geometric', p: 0.25 },
        k: 3,
    },
} as const;

function Definition({ kind }: { kind: Kind }) {
    switch (kind) {
        case 'binomial':
            return (
                <>
                    <LessonText name="binomial-definition">
                        The <strong>binomial distribution</strong> describes the number of successes in a fixed number
                        of independent trials. Each trial has two possible outcomes, success or failure.
                    </LessonText>
                    <LessonText name="binomial-parameters">
                        The two parameters are the number of trials <Tex>n</Tex> and the probability of success{' '}
                        <Tex>p</Tex>, which is the same for each trial. The number of successes <Tex>X</Tex> can range
                        from 0 to <Tex>n</Tex>.
                    </LessonText>
                </>
            );
        case 'poisson':
            return (
                <>
                    <LessonText name="poisson-definition">
                        The <strong>Poisson distribution</strong> describes the number of events <Tex>X</Tex> in a fixed
                        interval when events occur independently, one at a time, at a constant average rate.
                    </LessonText>
                    <LessonText name="poisson-parameters">
                        Its only parameter, <Tex>{String.raw`\lambda`}</Tex>, is the expected number of events in the
                        interval. It is also the variance of <Tex>X</Tex>.
                    </LessonText>
                </>
            );
        case 'geometric':
            return (
                <>
                    <LessonText name="geometric-definition">
                        The <strong>geometric distribution</strong> describes the number of independent trials it takes
                        to observe the first success. The probability of success <Tex>p</Tex> is the same on each trial.
                    </LessonText>
                    <LessonText name="geometric-count">
                        We include the successful trial in the count <Tex>X</Tex>. If the first trial is a success,{' '}
                        <Tex>X=1</Tex>.
                    </LessonText>
                </>
            );
    }
}

function Formula({ kind }: { kind: Kind }) {
    return (
        <details className="min-w-0 rounded-2xl border border-dashed border-ink-3 px-4 py-3">
            <summary className="cursor-pointer font-semibold text-ink">
                <LessonText name="discrete-formula-title" as="span">
                    Probability mass function
                </LessonText>
            </summary>
            <div className="mt-3 flex flex-col gap-3">
                {kind === 'binomial' ? (
                    <>
                        <LessonText name="binomial-formula">
                            One particular sequence of <Tex>k</Tex> successes and <Tex>n-k</Tex> failures has
                            probability <Tex>{String.raw`p^k(1-p)^{n-k}`}</Tex>. We multiply by the number of ways to
                            arrange those successes.
                        </LessonText>
                        <Tex
                            display
                            className="overflow-x-auto text-sm text-ink sm:text-base"
                        >{String.raw`P(X=k)=\binom{n}{k}p^k(1-p)^{n-k}`}</Tex>
                    </>
                ) : kind === 'geometric' ? (
                    <>
                        <LessonText name="geometric-formula">
                            For the first success to occur on trial <Tex>k</Tex>, we need <Tex>k-1</Tex> failures
                            followed by one success. We multiply their probabilities because the trials are independent.
                        </LessonText>
                        <Tex
                            display
                            className="overflow-x-auto text-sm text-ink sm:text-base"
                        >{String.raw`P(X=k)=(1-p)^{k-1}p`}</Tex>
                    </>
                ) : (
                    <>
                        <LessonText name="poisson-formula">
                            Here <Tex>k</Tex> is the number of events. When <Tex>k=0</Tex>, the formula reduces to{' '}
                            <Tex>{String.raw`P(X=0)=e^{-\lambda}`}</Tex>.
                        </LessonText>
                        <Tex
                            display
                            className="overflow-x-auto text-sm text-ink sm:text-base"
                        >{String.raw`P(X=k)=\frac{e^{-\lambda}\lambda^k}{k!}`}</Tex>
                    </>
                )}
            </div>
        </details>
    );
}

function Simulation({
    model,
    selected,
    seed,
    onSimulate,
}: {
    model: DiscreteModel;
    selected: Mass;
    seed: number;
    onSimulate: () => void;
}) {
    const draws = useMemo(() => {
        if (!seed) return null;
        const random = seeded(seed);
        return Array.from({ length: 1000 }, () => drawCount(model, random));
    }, [model, seed]);
    const { mean, variance } = moments(model);
    const { k, probability, cumulative } = selected;
    const average = draws ? draws.reduce((sum, draw) => sum + draw, 0) / draws.length : 0;
    return (
        <>
            <LessonText as="h3" name="discrete-simulation" className="text-lg font-bold text-ink">
                Simulation with 1,000 draws
            </LessonText>
            <SimulationTable
                rows={[
                    [
                        'P(X = ' + k + ')',
                        percent(probability),
                        draws && percent(draws.filter((draw) => draw === k).length / draws.length),
                    ],
                    [
                        'P(X ≤ ' + k + ')',
                        percent(cumulative),
                        draws && percent(draws.filter((draw) => draw <= k).length / draws.length),
                    ],
                    ['Mean', mean.toFixed(2), draws && average.toFixed(2)],
                    [
                        'Variance',
                        variance.toFixed(2),
                        draws &&
                            (draws.reduce((sum, draw) => sum + (draw - average) ** 2, 0) / (draws.length - 1)).toFixed(
                                2,
                            ),
                    ],
                ]}
                onSimulate={onSimulate}
            />
        </>
    );
}

function CountExperiment({ kind }: { kind: Kind }) {
    const [model, setModel] = useState<DiscreteModel>(settings[kind].model);
    const [cutoff, setCutoff] = useState<number>(settings[kind].k);
    const [seed, setSeed] = useState(0);
    const masses = massGrid(model);
    const min = masses[0].k;
    const max = masses[masses.length - 1].k;
    const selected = masses[Math.min(cutoff, max) - min];

    return (
        <div className="flex min-w-0 flex-col gap-4 leading-relaxed text-ink-2">
            <Definition kind={kind} />
            <div className="flex flex-wrap items-center justify-center gap-2">
                {model.kind === 'binomial' && (
                    <NumberControl
                        label="Trials (n)"
                        min={2}
                        max={30}
                        value={model.n}
                        onChange={(n) => setModel({ ...model, n })}
                    />
                )}
                {model.kind === 'poisson' ? (
                    <NumberControl
                        label="Expected count (λ)"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={model.lambda}
                        onChange={(lambda) => setModel({ ...model, lambda })}
                    />
                ) : (
                    <NumberControl
                        label="Probability of success (p)"
                        min={0.1}
                        max={0.95}
                        step={0.05}
                        format={(p) => Math.round(100 * p) + '%'}
                        value={model.p}
                        onChange={(p) => setModel({ ...model, p })}
                    />
                )}
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                        setModel(settings[kind].model);
                        setCutoff(settings[kind].k);
                        setSeed(0);
                    }}
                >
                    Reset
                </button>
            </div>
            <LessonText name="discrete-pmf">
                The <strong>probability mass function</strong> (PMF) gives the probability that <Tex>X</Tex> equals a
                particular value <Tex>k</Tex>.
            </LessonText>
            <LessonText name="discrete-drag" className="text-center text-sm">
                Drag either orange dot to change the cutoff.
            </LessonText>
            <DiscreteProbability masses={masses} selected={selected} xLabel={settings[kind].axis} onChange={setCutoff}>
                <LessonText name="discrete-cdf" className="my-2">
                    The <strong>cumulative distribution function</strong> (CDF) gives the probability that <Tex>X</Tex>{' '}
                    is less than or equal to <Tex>k</Tex>. Its jump at <Tex>k</Tex> equals the height of the
                    corresponding bar above.
                </LessonText>
            </DiscreteProbability>
            <div className="flex justify-center">
                <NumberControl label="Cutoff (k)" min={min} max={max} value={selected.k} onChange={setCutoff} />
            </div>
            {kind !== 'binomial' && (
                <LessonText name="discrete-tail" className="text-sm">
                    Larger counts are possible. Values beyond the right edge have total probability{' '}
                    <>{percent(1 - masses[masses.length - 1].cumulative)}</>.
                </LessonText>
            )}
            <Simulation seed={seed} model={model} selected={selected} onSimulate={() => setSeed(seed + 1)} />
            <Formula kind={kind} />
        </div>
    );
}

export function DiscreteDistributionWalkthrough({ kind }: { kind: Kind }) {
    return (
        <Walkthrough
            steps={[
                {
                    label: 'Probabilities',
                    title: settings[kind].title,
                    figure: null,
                    slots: { distribution: <CountExperiment kind={kind} key={kind} /> },
                },
            ]}
            current={0}
            onChange={() => {}}
        />
    );
}
