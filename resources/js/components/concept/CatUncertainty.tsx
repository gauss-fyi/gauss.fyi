import { type ReactNode, useState } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { Tex } from '@/components/math/Tex';
import { CritterIcon } from '@/components/viz/Critters';
import { DotPile } from '@/components/viz/DotPile';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import { KM, MAX_CATS, meanCurve, type catSampleStats, type parseCatState } from '@/lib/catSampling';
import { randomSeed } from '@/lib/examples';
import { measurement } from '@/lib/units';
import { normalBands, seBracket, SEFormula } from './CatPrecision';
import { LessonText } from './LessonText';

type Sample = ReturnType<typeof catSampleStats>;
type State = ReturnType<typeof parseCatState>;

interface Props {
    sample: Sample;
    state: State;
    update: (change: Partial<State>) => void;
    children: ReactNode;
}

export function CatUncertainty({ sample, state, update, children }: Props) {
    const distance = measurement(useUnits(), 'km');
    const [page, setPage] = useState(0);
    const size = sample.values.length;
    const start = page * 10;
    const choices = state.weights.flatMap((weight, i) => (weight > 0 ? [i * KM] : []));
    const draw = (n: number) => {
        setPage(0);
        update({ uncertaintySize: n, uncertaintySeed: randomSeed(), uncertaintyCats: null });
    };
    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className="flex flex-wrap items-center justify-center gap-2 max-[25rem]:[&_[role=group]_button]:px-1">
                <NumberControl
                    label="Cats per sample"
                    min={2}
                    max={MAX_CATS}
                    step={1}
                    log
                    format={compact}
                    value={size}
                    presets={[2, 5, 10, 20, 25, 50, 100, MAX_CATS]}
                    onChange={draw}
                />
                <button className="btn btn-primary btn-sm" type="button" onClick={() => draw(size)}>
                    Draw another sample
                </button>
            </div>
            {children}
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 rounded-full border border-ink bg-series-2" />
                    <strong>{state.uncertaintyCats ? 'Custom sample' : 'Random sample'}</strong>
                    <span className="font-mono text-xs text-ink-2">
                        {start + 1}–{Math.min(start + 10, size)} of {size}
                    </span>
                </div>
                {size > 10 && (
                    <div className="flex gap-2">
                        <button type="button" className="btn btn-sm" disabled={!page} onClick={() => setPage(page - 1)}>
                            Previous cats
                        </button>
                        <button
                            type="button"
                            className="btn btn-sm"
                            disabled={start + 10 >= size}
                            onClick={() => setPage(page + 1)}
                        >
                            Next cats
                        </button>
                    </div>
                )}
            </div>
            <div className="@container">
                <div className="grid grid-cols-2 gap-2 @min-[33rem]:grid-cols-5">
                    {Array.from(sample.values.slice(start, start + 10), (value, i) => (
                        <label
                            key={start + i}
                            className="flex items-center justify-center gap-1 rounded-xl bg-paper-2 px-1 py-2 font-mono text-xs"
                        >
                            <CritterIcon id="cats" />
                            <select
                                aria-label={`Distance for cat ${start + i + 1}`}
                                className="min-w-0 cursor-pointer bg-transparent"
                                value={value}
                                onChange={(event) => {
                                    const chosen = Array.from(sample.values);
                                    chosen[start + i] = Number(event.target.value);
                                    update({ uncertaintyCats: chosen });
                                }}
                            >
                                {choices.map((v) => (
                                    <option key={v} value={v}>
                                        {distance.format(v, 2)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function SampleStatistics({ sample }: { sample: Sample }) {
    const distance = measurement(useUnits(), 'km');
    return (
        <dl className="flex flex-wrap justify-center gap-x-6 gap-y-2 rounded-2xl bg-paper-2 px-3 py-4 text-sm text-ink">
            {(
                [
                    ['Sample mean', '\\bar{x}', sample.average],
                    ['Sample SD', 's', sample.sd],
                ] as const
            ).map(([label, symbol, value]) => (
                <div key={label} className="flex items-baseline gap-2">
                    <dt>
                        {label} <Tex>{symbol + ' ='}</Tex>
                    </dt>
                    <dd className="font-mono font-semibold">{distance.format(value, 4)}</dd>
                </div>
            ))}
        </dl>
    );
}

export function EstimateSE({ sample }: { sample: Sample }) {
    return (
        <div className="rounded-2xl bg-paper-2 p-4 text-ink">
            <SEFormula sd={sample.sd} n={sample.values.length} estimated />
        </div>
    );
}

export function EstimateCurve({ sample, coverage = false }: { sample: Sample; coverage?: boolean }) {
    const distance = measurement(useUnits(), 'km');
    const { average: mean, sd, se, values } = sample;
    const curve = meanCurve({ mean, sd }, values.length);
    if (!curve)
        return (
            <div role="status" className="rounded-xl bg-paper-2 p-3 text-sm">
                {coverage ? (
                    <LessonText name="cat-zero-ranges">The three ranges collapse to the sample mean.</LessonText>
                ) : (
                    <LessonText name="cat-zero-spread">
                        All sampled distances are equal. The estimated SE is zero, so there is no normal curve to draw.
                    </LessonText>
                )}
            </div>
        );
    const bands = normalBands(mean, se, distance);
    const label = 'Sample mean = ' + distance.format(mean, 4);
    return (
        <div className="min-w-0 text-ink">
            <DotPile
                curveOnly
                curve={curve}
                height={coverage ? 365 : 260}
                domain={[curve.xs[0], curve.xs[curve.xs.length - 1]]}
                bracket={coverage ? undefined : seBracket(mean, se, distance)}
                bands={coverage ? bands : undefined}
                markers={[{ tone: 'gold', value: mean, label: 'x̄ = ' + distance.format(mean, 4) }]}
                unit={distance.symbol}
                digits={3}
                format={(v, digits) => distance.format(v, Math.max(2, digits))}
                description={`Estimated normal curve. ${label}`}
            />
            {coverage && (
                <>
                    <table className="mt-3 w-full text-right text-xs tabular-nums sm:text-sm">
                        <thead className="text-ink-2">
                            <tr>
                                <th scope="col" className="text-left">
                                    Range
                                </th>
                                <th scope="col">Lower</th>
                                <th scope="col">Upper</th>
                                <th scope="col">Inside</th>
                            </tr>
                        </thead>
                        <tbody className="font-mono">
                            {bands
                                .slice()
                                .reverse()
                                .map(({ lower, upper, z, percent }) => (
                                    <tr key={z} className="border-t border-rule">
                                        <th scope="row" className="py-2 text-left">
                                            ±{z} SE
                                        </th>
                                        <td>{distance.format(lower, 3)}</td>
                                        <td>{distance.format(upper, 3)}</td>
                                        <td className="font-semibold text-series-1">{percent.toFixed(2)}%</td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                    <LessonText name="cat-estimated-proportions" className="mt-3 text-sm text-ink-2">
                        These percentages describe the fitted normal curve. If the few cats we sample happen to travel
                        similar distances, we may underestimate the standard error. Our ranges would then be too narrow
                        and could contain fewer sample means than the table suggests.
                    </LessonText>
                </>
            )}
        </div>
    );
}

// Keep the hypothesis fixed when the reader switches units.
const nullMean = measurement('us', 'km').source(2);

export function CatInference({ sample, custom }: { sample: Sample; custom: boolean }) {
    const distance = measurement(useUnits(), 'km');
    const stats = useStats();
    if (!sample.se) {
        return (
            <LessonText name="cat-inference-zero">
                All the sampled distances are equal. Draw another sample to see the confidence interval and p-value.
            </LessonText>
        );
    }
    const { lower, upper } = normalBands(sample.average, sample.se, distance)[0];
    const gap = Math.abs(sample.average - nullMean);
    const z = gap / sample.se;
    const p = stats && 2 * stats.normal_cdf_grid(Float64Array.of(-z))[0];
    const result =
        p === undefined ? '…' : p < 0.001 ? 'p < 0.001' : p > 0.999 && p < 1 ? 'p > 0.999' : 'p = ' + p.toFixed(3);
    const proportion =
        p === undefined
            ? '…'
            : p < 0.001
              ? 'less than 0.1%'
              : p > 0.999 && p < 1
                ? 'more than 99.9%'
                : 'about ' + (100 * p).toFixed(1) + '%';
    return (
        <div className="flex flex-col gap-4">
            <LessonText name="cat-inference-interval">
                But look at the last row of the table above. Using the normal approximation, we already have a{' '}
                <strong>99% confidence interval</strong> for the population mean, from{' '}
                <>
                    <strong>{distance.format(lower, 3)}</strong>
                </>{' '}
                to{' '}
                <>
                    <strong>{distance.format(upper, 3)}</strong>
                </>
                . About 99% of the area under the fitted normal curve lies between those limits.
            </LessonText>
            <LessonText name="cat-inference-coverage">
                The confidence level tells us how often the method works. If the normal approximation holds, about 99%
                of the intervals we construct from repeated random samples will contain the true population mean.
            </LessonText>
            <LessonText name="cat-inference-p">
                Suppose we wanted to test whether the cats travel an average of <>{distance.format(nullMean, 3)}</> per
                day. Using the same normal approximation, our two-sided test gives us{' '}
                <>
                    <strong>{result}</strong>
                </>
                .
            </LessonText>
            <LessonText name="cat-inference-tail">
                Our sample mean of <>{distance.format(sample.average, 4)}</> is{' '}
                <>{distance.format(gap, distance.value(gap) < 0.001 ? 6 : 4)}</> away from the hypothesized mean. If the
                true mean were <>{distance.format(nullMean, 3)}</> per day, we’d expect{' '}
                <>
                    <strong>{proportion}</strong>
                </>{' '}
                of samples this size to have a mean at least that far away, in either direction.
            </LessonText>
            {custom && (
                <LessonText name="cat-inference-custom" className="text-sm text-ink-2">
                    With hand-picked cats, these numbers only illustrate the calculation.
                </LessonText>
            )}
        </div>
    );
}
