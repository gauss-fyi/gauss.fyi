import { type ReactNode, useDeferredValue, useMemo } from 'react';
import { compact, NumberControl } from '@/components/controls/NumberControl';
import { DotPile } from '@/components/viz/DotPile';
import { usePrefersDark } from '@/hooks/useMediaQuery';
import { useDraws } from '@/hooks/useSimulation';
import { useStats } from '@/hooks/useStats';
import { useUnits } from '@/hooks/useUnits';
import {
    COMPARISON_DRAWS,
    KM,
    MAX_CATS,
    MAX_KM,
    catPopulation,
    groupedCatMeans,
    meanBand,
    meanCurve,
    type parseCatState,
} from '@/lib/catSampling';
import { RunningMoments } from '@/lib/examples';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';

type State = ReturnType<typeof parseCatState>;
interface Props {
    state: State;
    update: (changes: Partial<State>) => void;
    seed: number;
    children: ReactNode;
}

const row = 'flex flex-wrap items-center justify-center gap-2';

export function CatPrecision({ state, update, seed, children }: Props) {
    const compare = state.step === 5;
    const size = compare ? state.precisionSize : state.uncertaintySize;
    const n = useDeferredValue(size);
    const weights = useDeferredValue(state.weights);
    const { moments } = useMemo(() => catPopulation(weights), [weights]);
    const distance = measurement(useUnits(), 'km');
    const dark = usePrefersDark();
    const runSeed = state.precisionSeed < 0 ? seed : state.precisionSeed;
    const run = useDraws(
        { kind: 'cat-statistic', weights, sampleSize: n, statistic: 'mean' },
        COMPARISON_DRAWS * (compare ? 4 : 1),
        runSeed,
    );
    const multiple = compare ? 1 : state.seHundredths / 100;
    const { series, domain, curve } = useMemo(() => {
        // The worker retains the longer run when moving from the two plots to one.
        const count = Math.min(COMPARISON_DRAWS, compare ? Math.floor(run.received / 4) : run.received);
        const series = [run.values.subarray(0, count)];
        if (compare) series.push(groupedCatMeans(run.values.subarray(0, count * 4)));
        let min = moments.mean,
            max = moments.mean;
        for (const means of series) {
            for (const value of means) {
                min = Math.min(min, value);
                max = Math.max(max, value);
            }
        }
        const curve = meanCurve(moments, n, min, max);
        const domain: [number, number] = curve ? [curve.xs[0], curve.xs[curve.xs.length - 1]] : [0, MAX_KM];
        return { series, domain, curve };
    }, [run.received, run.values, compare, moments, n]);

    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={row}>
                <NumberControl
                    label="Cats per sample"
                    min={1}
                    max={compare ? MAX_CATS / 4 : MAX_CATS}
                    format={compact}
                    log
                    value={size}
                    presets={[1, 5, 10, 20, 50, 100, compare ? 250 : MAX_CATS]}
                    onChange={(v) => update(compare ? { precisionSize: v } : { uncertaintySize: v })}
                />
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => update({ precisionSeed: (runSeed + 1) >>> 0 })}
                >
                    Redraw
                </button>
            </div>
            {!compare && (
                <div className={row}>
                    <NumberControl
                        label="Standard errors"
                        min={0}
                        max={3}
                        step={0.01}
                        value={multiple}
                        presets={[1, 1.96, 2, 3]}
                        onChange={(v) => update({ seHundredths: Math.round(v * 100) })}
                    />
                </div>
            )}
            {run.error && <div role="alert">{run.error}</div>}
            {series.map((values, index) => {
                const cats = index === 0 ? n : 4 * n;
                const band = meanBand(moments, cats, multiple, values);
                const sd = new RunningMoments().of(values, values.length)?.sd;
                return (
                    <div key={index} className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-1 font-mono text-sm">
                            <strong>
                                {index === 0 ? 'n' : '4n'} = {compact(cats)}
                            </strong>
                            <span className="text-xs text-ink-2">{values.length.toLocaleString('en-US')} samples</span>
                        </div>
                        <DotPile
                            values={values}
                            received={values.length}
                            total={Math.max(1, values.length)}
                            shown={values.length}
                            height={compare ? 196 : 300}
                            center={0}
                            domain={domain}
                            spread={curve?.sd ?? 1}
                            resolution={KM / n}
                            curve={compare ? undefined : curve}
                            band={band}
                            markers={[
                                { tone: 'gold', value: moments.mean, label: 'μ = ' + distance.number(moments.mean, 4) },
                            ]}
                            unit={distance.symbol}
                            digits={3}
                            format={(v, digits) => distance.format(v, Math.max(2, digits))}
                            item={{ one: 'sample mean', many: 'samples' }}
                            redrawKey={String(dark)}
                            description={
                                'Sample means for ' +
                                cats +
                                ' cats in ' +
                                distance.symbol +
                                ', shaded within ' +
                                multiple +
                                ' SE of the population mean'
                            }
                        />
                        <div className="flex flex-col gap-2 rounded-2xl bg-paper-2 p-3 text-center text-sm">
                            <div className="font-mono">
                                μ ± {multiple} SE · {distance.format(band.lower, 4)} to {distance.format(band.upper, 4)}
                            </div>
                            {compare ? (
                                <div className={row + ' gap-x-5 text-ink-2'}>
                                    <span>
                                        <LessonText as="span" name="cat-precision-sd">
                                            SD of sample means
                                        </LessonText>{' '}
                                        <strong className="font-mono text-ink">
                                            {sd === undefined ? '—' : distance.format(sd, 4)}
                                        </strong>
                                    </span>
                                    <span>
                                        SE = σ/√{cats} ={' '}
                                        <strong className="font-mono text-ink">{distance.format(band.se, 4)}</strong>
                                    </span>
                                </div>
                            ) : (
                                <Percentages
                                    observed={values.length ? band.inside / values.length : undefined}
                                    multiple={multiple}
                                    hasSpread={band.se > 0}
                                />
                            )}
                        </div>
                    </div>
                );
            })}
            {children}
        </div>
    );
}

function Percentages({
    observed,
    multiple,
    hasSpread,
}: {
    observed: number | undefined;
    multiple: number;
    hasSpread: boolean;
}) {
    const stats = useStats();
    const cdf = hasSpread && stats?.normal_cdf_grid(new Float64Array([-multiple, multiple]));
    const normal = cdf ? cdf[1] - cdf[0] : undefined;
    const pct = (p: number | undefined) => (p === undefined ? '—' : (100 * p).toFixed(2) + '%');
    return (
        <table className="mx-auto w-full max-w-md text-right text-xs sm:text-sm">
            <thead className="text-ink-2">
                <tr>
                    <th />
                    <th scope="col">
                        <LessonText as="span" name="cat-band-inside">
                            Inside
                        </LessonText>
                    </th>
                    <th scope="col">
                        <LessonText as="span" name="cat-band-outside">
                            Outside
                        </LessonText>
                    </th>
                </tr>
            </thead>
            <tbody className="font-mono">
                <tr>
                    <th scope="row" className="text-left font-sans text-series-1">
                        <LessonText as="span" name="cat-band-draws">
                            Sample means
                        </LessonText>
                    </th>
                    <td>{pct(observed)}</td>
                    <td>{pct(observed === undefined ? undefined : 1 - observed)}</td>
                </tr>
                <tr>
                    <th scope="row" className="text-left font-sans text-series-2">
                        <LessonText as="span" name="cat-band-normal">
                            Normal curve
                        </LessonText>
                    </th>
                    <td>{pct(normal)}</td>
                    <td>{pct(normal === undefined ? undefined : 1 - normal)}</td>
                </tr>
            </tbody>
        </table>
    );
}
