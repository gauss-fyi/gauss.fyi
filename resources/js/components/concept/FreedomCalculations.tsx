import { Derivation, relation } from '@/components/math/Derivation';
import { Tex } from '@/components/math/Tex';

import { type Critter, mean } from '@/lib/spread';
import type { varianceExamples } from '@/lib/freedom';

type Samples = ReturnType<typeof varianceExamples>;

export function RegressionEquation({ x, y }: { x: string; y: string }) {
    return (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\text{${y}}_i = \beta_0 + \beta_1 \, \text{${x}}_i + \varepsilon_i`}
        </Tex>
    );
}

export function DegreesOfFreedomTable() {
    return (
        <table className="w-full text-[15px] tabular-nums">
            <caption className="sr-only">Degrees of freedom left after each estimate</caption>
            <thead>
                <tr className="text-left text-ink-3">
                    <th scope="col" className="py-1 font-normal">
                        Estimate
                    </th>
                    <th scope="col" className="py-1 text-right font-normal">
                        Parameters
                    </th>
                    <th scope="col" className="py-1 text-right font-normal">
                        df
                    </th>
                </tr>
            </thead>
            <tbody className="font-mono text-ink">
                {[
                    ['Nothing', '0', 'n'],
                    ['A mean', '1', 'n − 1'],
                    ['A line', '2', 'n − 2'],
                    ['k parameters', 'k', 'n − k'],
                ].map(([estimate, k, df]) => (
                    <tr key={estimate} className="border-t border-rule">
                        <th scope="row" className="py-1 text-left font-sans font-normal text-ink-2">
                            {estimate}
                        </th>
                        <td className="py-1 text-right">{k}</td>
                        <td className="py-1 text-right">{df}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// Decimal places that show the mean of `n` values exactly: the values sit on
// a grid of `critter.step`, so the mean sits on a grid of `step / n`.
export function meanPlaces(critter: Critter, n: number): number {
    const grain = critter.step / n;
    for (let places = critter.digits; places < critter.digits + 4; places++) {
        const scaled = grain * 10 ** places;
        if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return places;
    }

    return critter.digits + 2;
}

// A number for TeX: hyphen-minus is typeset as a minus sign there, and a
// rounded zero loses its sign.
export const texNumber = (value: number, places: number) => {
    const text = value.toFixed(places);

    return Number(text) === 0 ? text.replace('-', '') : text;
};

// The mean worked out from all ten values, when it is the number solved for.
export function meanSolveLines(critter: Critter, values: number[], places: number): string[] {
    const n = values.length;
    const total = values.reduce((sum, value) => sum + value, 0);

    const eq = relation(critter.digits, total) === '=' ? relation(places, total / n) : '\\approx';

    return [
        String.raw`\bar{x} &= \frac{x_1 + x_2 + \cdots + x_{${n}}}{${n}}`,
        String.raw`&${eq} \frac{${texNumber(total, critter.digits)}}{${n}} ${eq} ${texNumber(total / n, places)}\text{ ${critter.unit}}`,
    ];
}

export function SampleVariance({ critter, sample }: { critter: Critter; sample: number[] }) {
    const samplePlaces = meanPlaces(critter, sample.length);
    const sampleMean = mean(sample);
    const ss = sample.reduce((sum, value) => sum + (value - sampleMean) ** 2, 0);
    return (
        <Derivation
            lines={[
                String.raw`\text{SS} &= \sum_{i=1}^{10}(x_i - \bar{x})^2 ${relation(samplePlaces * 2, ss)} ${texNumber(ss, samplePlaces * 2)}`,
                String.raw`s^2 &= \frac{\text{SS}}{9} \approx ${texNumber(ss / 9, 3)}`,
                String.raw`s &= \sqrt{s^2} \approx ${texNumber(Math.sqrt(ss / 9), 3)}\text{ ${critter.unit}}`,
            ]}
        />
    );
}

export function Reduction({ sample, populationMean }: { sample: Samples[number]; populationMean: number }) {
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

export function DifferenceInSS({ second }: { second: Samples[number] }) {
    return <Derivation lines={[String.raw`${second.populationSS} - ${second.sampleSS} &= ${second.reduction}`]} />;
}
export function SampleDeviation({ fifth, populationMean }: { fifth: Samples[number]; populationMean: number }) {
    const first = fifth.observations[0];
    const deviation = first - fifth.sampleMean;
    return (
        <Derivation
            lines={[
                String.raw`${first} - ${populationMean} &= (${first} - ${fifth.sampleMean}) + (${fifth.sampleMean} - ${populationMean})`,
                String.raw`&= (${deviation}) + (${fifth.error})`,
                String.raw`&= ${first - populationMean}`,
            ]}
        />
    );
}
