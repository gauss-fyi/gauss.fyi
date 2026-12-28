import { median } from 'd3-array';
import { useMemo, useState } from 'react';

import { NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { ContinuousCdf } from '@/components/viz/ContinuousCdf';
import { SimulationTable } from '@/components/viz/SimulationTable';
import { grid } from '@/components/viz/chart';
import { useStats } from '@/hooks/useStats';
import { percent } from '@/lib/probability';
import { LessonText } from './LessonText';
import { Walkthrough } from './Walkthrough';

type Kind = 'beta' | 'gamma' | 'chi-square' | 'weibull' | 'cauchy';

const shape = { min: 0.5, max: 12, step: 0.5 };
const settings = {
    beta: {
        first: { ...shape, label: 'Shape (α)', value: 4 },
        second: { ...shape, label: 'Shape (β)', value: 2 },
        cutoff: 0.5,
        limit: () => 1,
        density: String.raw`f(x) = \frac{x^{\alpha-1}(1-x)^{\beta-1}}{B(\alpha,\beta)},\quad 0<x<1`,
    },
    gamma: {
        first: { label: 'Shape (k)', value: 3, min: 1, max: 12, step: 1 },
        second: { label: 'Scale (θ)', value: 2, min: 0.5, max: 5, step: 0.5 },
        cutoff: 6,
        limit: (k: number, scale: number) => Math.ceil(scale * (k + 4 * Math.sqrt(k))),
        density: String.raw`f(x) = \frac{x^{k-1}e^{-x/\theta}}{\Gamma(k)\,\theta^k},\quad x>0`,
    },
    'chi-square': {
        first: { label: 'Degrees of freedom (k)', value: 4, min: 1, max: 40, step: 1 },
        second: null,
        cutoff: 4,
        limit: (k: number) => Math.ceil(k + 4 * Math.sqrt(2 * k)),
        density: String.raw`f(x) = \frac{x^{k/2-1}e^{-x/2}}{2^{k/2}\,\Gamma(k/2)},\quad x>0`,
    },
    cauchy: {
        first: { label: 'Location (x₀)', value: 0, min: -4, max: 4, step: 0.5 },
        second: { label: 'Scale (γ)', value: 1, min: 0.5, max: 3, step: 0.5 },
        cutoff: 1,
        limit: () => 10,
        density: String.raw`f(x) = \frac{1}{\pi\gamma\left[1+\left(\frac{x-x_0}{\gamma}\right)^2\right]}`,
    },
    weibull: {
        first: { label: 'Shape (k)', value: 2, min: 0.7, max: 5, step: 0.1 },
        second: { label: 'Scale (λ)', value: 3, min: 0.5, max: 10, step: 0.5 },
        cutoff: 3,
        limit: (k: number, scale: number) => Math.ceil(scale * Math.log(200) ** (1 / k)),
        density: String.raw`f(x) = \frac{k}{\lambda}\left(\frac{x}{\lambda}\right)^{k-1} e^{-(x/\lambda)^k},\quad x>0`,
    },
};

function Definition({ kind, first }: { kind: Kind; first: number }) {
    switch (kind) {
        case 'beta':
            return (
                <>
                    <LessonText name="beta-definition">
                        The <strong>beta distribution</strong> is a continuous probability distribution on the interval
                        from 0 to 1. We often use it to model proportions and probabilities.
                    </LessonText>
                    <LessonText name="beta-shapes">
                        When the two shape parameters <Tex>{String.raw`\alpha`}</Tex> and <Tex>{String.raw`\beta`}</Tex>{' '}
                        are equal, the distribution is symmetric around 0.5. Increasing <Tex>{String.raw`\alpha`}</Tex>{' '}
                        alone shifts probability toward 1. Increasing <Tex>{String.raw`\beta`}</Tex> alone shifts it
                        toward 0.
                    </LessonText>
                </>
            );
        case 'gamma':
            return (
                <>
                    <LessonText name="gamma-definition">
                        The <strong>gamma distribution</strong> is a continuous distribution for positive values. We
                        often use it to model waiting times.
                    </LessonText>
                    <LessonText name="gamma-parameters">
                        We use two parameters, the shape <Tex>k</Tex> and the scale <Tex>{String.raw`\theta`}</Tex>. As{' '}
                        <Tex>k</Tex> increases, the distribution becomes less skewed. Doubling the scale while holding
                        the shape constant doubles both the mean and the standard deviation.
                    </LessonText>
                </>
            );
        case 'chi-square':
            return (
                <>
                    <LessonText name="chi-square-squares">
                        If we square <Tex>k</Tex> independent standard normal random variables and add them together,
                        the sum follows a <strong>chi-square distribution</strong> with <Tex>k</Tex> degrees of freedom.
                    </LessonText>
                    <Tex display>
                        {first === 1
                            ? 'X = Z_1^2'
                            : first === 2
                              ? 'X = Z_1^2 + Z_2^2'
                              : String.raw`X = Z_1^2 + \cdots + Z_{${first}}^2`}
                    </Tex>
                </>
            );
        case 'cauchy':
            return (
                <>
                    <LessonText name="cauchy-definition">
                        The <strong>Cauchy distribution</strong> is a symmetric, continuous probability distribution
                        with heavy tails. Values far from the center occur much more often than they do under the normal
                        distribution.
                    </LessonText>
                    <LessonText name="cauchy-parameters">
                        The location parameter <Tex>x_0</Tex> is the median. The scale parameter{' '}
                        <Tex>{String.raw`\gamma`}</Tex> tells us how far the 25th and 75th percentiles are from the
                        median. Half of the observations fall between <Tex>{String.raw`x_0-\gamma`}</Tex> and{' '}
                        <Tex>{String.raw`x_0+\gamma`}</Tex>.
                    </LessonText>
                    <LessonText name="cauchy-standard">
                        The <strong>standard Cauchy distribution</strong> has a location of 0 and a scale of 1. It’s the
                        t-distribution with one degree of freedom.
                    </LessonText>
                </>
            );
        case 'weibull':
            return (
                <>
                    <LessonText name="weibull-definition">
                        The <strong>Weibull distribution</strong> is a continuous distribution for positive values. We
                        often use it to model the time until an event occurs.
                    </LessonText>
                    <LessonText name="weibull-shape">
                        The rate at which the event occurs, given that it hasn’t occurred yet, is called the{' '}
                        <strong>hazard rate</strong>. It depends on the shape parameter <Tex>k</Tex>. The rate decreases
                        over time when <Tex>{'k<1'}</Tex>, stays constant when <Tex>k=1</Tex>, and increases when{' '}
                        <Tex>{'k>1'}</Tex>.
                    </LessonText>
                    <LessonText name="weibull-scale">
                        At the time given by the scale parameter <Tex>{String.raw`\lambda`}</Tex>, the probability that
                        the event has occurred is about 63.2% for any value of <Tex>k</Tex>.
                    </LessonText>
                </>
            );
    }
}

function Simulation({
    cutoff,
    probability,
    mean,
    variance,
    location,
    draws,
    onSimulate,
}: {
    cutoff: number;
    probability: number;
    mean: number;
    variance: number;
    location?: number;
    draws: Float64Array | undefined;
    onSimulate: () => void;
}) {
    const average = draws ? draws.reduce((sum, x) => sum + x, 0) / draws.length : 0;
    const format = (v: number) => (Math.abs(v) >= 10000 ? v.toExponential(2) : String(+v.toFixed(4)));
    const medianRow: [string, string, string | null][] =
        location === undefined ? [] : [['Median', format(location), draws ? format(median(draws)!) : null]];
    return (
        <>
            <LessonText as="h3" name="continuous-simulation" className="text-lg font-bold text-ink">
                Simulation with 1,000 draws
            </LessonText>
            <SimulationTable
                rows={[
                    [
                        'P(X ≤ ' + cutoff + ')',
                        percent(probability),
                        draws ? percent(draws.filter((x) => x <= cutoff).length / draws.length) : null,
                    ],
                    ...medianRow,
                    ['Mean', Number.isNaN(mean) ? 'Undefined' : format(mean), draws ? format(average) : null],
                    [
                        'Variance',
                        Number.isNaN(variance) ? 'Undefined' : format(variance),
                        draws
                            ? format(draws.reduce((sum, x) => sum + (x - average) ** 2, 0) / (draws.length - 1))
                            : null,
                    ],
                ]}
                onSimulate={onSimulate}
            />
        </>
    );
}

function Distribution({ kind }: { kind: Kind }) {
    const stats = useStats();
    const model = settings[kind];
    const [first, setFirst] = useState(model.first.value);
    const [second, setSecond] = useState(model.second?.value ?? 1);
    const [selected, setSelected] = useState(model.cutoff);
    const [seed, setSeed] = useState(0);
    const draws = useMemo(
        () => (seed ? stats?.continuous_draws(kind, first, second, seed) : undefined),
        [stats, kind, first, second, seed],
    );
    const definition = <Definition kind={kind} first={first} />;
    if (!stats)
        return (
            <>
                {definition}
                <div role="status">Loading curves…</div>
            </>
        );
    const limit = model.limit(first, second);
    const min = kind === 'cauchy' ? -limit : 0;
    const step = limit > 10 ? 0.1 : 0.01;
    const cutoff = Math.min(limit, +selected.toFixed(step === 0.1 ? 1 : 2));
    const xs = grid(min, limit, 401);
    const index = xs.findIndex((x) => x >= cutoff);
    if (xs[index] !== cutoff) xs.splice(index, 0, cutoff);
    const values = stats.continuous_grid(kind, first, second, xs);
    const points = xs.map((x, i) => ({ x, density: values[2 + 2 * i], cdf: values[3 + 2 * i] }));

    return (
        <>
            {definition}
            <div className="flex flex-wrap items-center justify-center gap-2">
                <NumberControl {...model.first} value={first} onChange={setFirst} />
                {model.second && <NumberControl {...model.second} value={second} onChange={setSecond} />}
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                        setFirst(model.first.value);
                        setSecond(model.second?.value ?? 1);
                        setSelected(model.cutoff);
                        setSeed(0);
                    }}
                >
                    Reset
                </button>
            </div>
            <LessonText name="continuous-cdf">
                The area under the density curve to the left of a cutoff is the probability of a value at or below that
                cutoff. The <strong>cumulative distribution function</strong> (CDF) gives us this probability for each
                cutoff.
            </LessonText>
            <LessonText name="continuous-drag" className="text-center text-sm">
                Drag either orange dot to change the cutoff.
            </LessonText>
            <ContinuousCdf points={points} cutoff={cutoff} step={step} onChange={setSelected} />
            <div className="flex justify-center">
                <NumberControl
                    label="Cutoff (x)"
                    min={min}
                    max={limit}
                    step={step}
                    value={cutoff}
                    onChange={setSelected}
                />
            </div>
            {kind === 'cauchy' ? (
                <LessonText name="cauchy-tails" className="text-sm">
                    The graph leaves out <>{percent(points[0].cdf)}</> of the probability to the left and{' '}
                    <>{percent(1 - points[points.length - 1].cdf)}</> to the right. The CDF includes the probability to
                    the left of the graph.
                </LessonText>
            ) : (
                kind !== 'beta' && (
                    <LessonText name="continuous-tail" className="text-sm">
                        The probability of a value beyond the right edge is{' '}
                        <>{percent(1 - points[points.length - 1].cdf)}</>.
                    </LessonText>
                )
            )}
            {kind === 'cauchy' && (
                <>
                    <LessonText name="cauchy-mean-heading" as="h3" className="text-lg font-bold text-ink">
                        Why doesn’t the Cauchy distribution have a mean?
                    </LessonText>
                    <LessonText name="cauchy-mean">
                        To calculate the population mean, we average all possible values, weighting each by its
                        probability density. For the Cauchy distribution, the contribution from each tail grows without
                        bound as we include more extreme values. Even though the distribution is symmetric, we can’t
                        subtract one infinity from another to get a mean.
                    </LessonText>
                    <LessonText name="cauchy-compare">
                        We can still calculate the mean and variance of a sample. Draw several samples of 1,000
                        observations and compare how much the sample mean and median change from one sample to the next.
                    </LessonText>
                </>
            )}
            <Simulation
                cutoff={cutoff}
                probability={points[index].cdf}
                mean={values[0]}
                variance={values[1]}
                location={kind === 'cauchy' ? first : undefined}
                draws={draws}
                onSimulate={() => setSeed(seed + 1)}
            />
            {kind === 'cauchy' && (
                <LessonText name="cauchy-averages">
                    The mean of 1,000 independent draws from a Cauchy distribution has the same distribution as a single
                    draw. You can see what happens as you increase the sample size in{' '}
                    <>
                        <a className="underline" href="/concepts/central-limit-theorem#finite-variance">
                            our simulation of sample means
                        </a>
                    </>
                    .
                </LessonText>
            )}
            <details className="min-w-0 rounded-2xl bg-paper-2 px-4 py-3">
                <summary className="cursor-pointer font-semibold text-ink">
                    <LessonText name="continuous-density-heading" as="span">
                        Probability density function
                    </LessonText>
                </summary>
                <Tex display className="overflow-x-auto text-sm text-ink sm:text-base">
                    {model.density}
                </Tex>
            </details>
        </>
    );
}

export function ContinuousDistributionWalkthrough({ kind }: { kind: Kind }) {
    const distribution = (
        <div className="flex min-w-0 flex-col gap-4 text-base leading-relaxed text-ink-2">
            <Distribution key={kind} kind={kind} />
        </div>
    );
    return (
        <Walkthrough
            current={0}
            onChange={() => {}}
            steps={[
                {
                    label: 'Distribution',
                    title: `What is the ${kind === 'weibull' ? 'Weibull' : kind === 'cauchy' ? 'Cauchy' : kind} distribution?`,
                    body: distribution,
                    figure: null,
                    slots: { distribution },
                },
            ]}
        />
    );
}
