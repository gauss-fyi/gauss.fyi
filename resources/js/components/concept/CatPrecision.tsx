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
    meanBand,
    meanCurve,
    standardErrorScale,
    type parseCatState,
} from '@/lib/catSampling';
import { RunningMoments, randomSeed } from '@/lib/examples';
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
    const standardError = state.step === 5;
    const size = standardError ? state.precisionSize : state.uncertaintySize;
    const n = useDeferredValue(size);
    const weights = useDeferredValue(state.weights);
    const { moments } = useMemo(() => catPopulation(weights), [weights]);
    const distance = measurement(useUnits(), 'km');
    const dark = usePrefersDark();
    const runSeed = state.precisionSeed < 0 ? seed : state.precisionSeed;
    const run = useDraws(
        { kind: 'cat-statistic', weights, sampleSize: n, statistic: 'mean' },
        COMPARISON_DRAWS,
        runSeed,
    );
    const multiple = standardError ? 1 : state.seHundredths / 100;
    const scale = useMemo(
        () => (standardError && moments.sd > 0 ? standardErrorScale(weights, moments, n) : undefined),
        [standardError, weights, moments, n],
    );
    const { values, domain, curve, band, sd } = useMemo(() => {
        const values = run.values.subarray(0, run.received);
        const curve = scale
            ? meanCurve(moments, n)
            : meanCurve(moments, n, Math.min(moments.mean, ...values), Math.max(moments.mean, ...values));
        const domain: [number, number] = curve ? [curve.xs[0], curve.xs[curve.xs.length - 1]] : [0, MAX_KM];
        return {
            values,
            domain,
            curve,
            band: meanBand(moments, n, multiple, values),
            sd: new RunningMoments().of(values, values.length)?.sd,
        };
    }, [run.received, run.values, moments, n, multiple, scale]);
    const z99 = 2.576;
    const bands = standardError
        ? curve && [
              { lower: moments.mean - z99 * band.se, upper: moments.mean + z99 * band.se, label: `±${z99} SE (≈99%)` },
              { lower: moments.mean - 2 * band.se, upper: moments.mean + 2 * band.se, label: '±2 SE (≈95%)' },
              { ...band, label: '±1 SE (≈68%)', halfWidthLabel: '1 SE = ' + distance.format(band.se, 4) },
          ]
        : [band];

    return (
        <div className="flex min-w-0 flex-col gap-4 text-ink">
            <div className={row + ' max-[25rem]:[&_[role=group]_button]:px-1'}>
                <NumberControl
                    label="Cats per sample"
                    min={1}
                    max={MAX_CATS}
                    format={compact}
                    log
                    value={size}
                    presets={[1, 5, 10, 20, 50, 100, MAX_CATS]}
                    onChange={(v) => update(standardError ? { precisionSize: v } : { uncertaintySize: v })}
                />
                <button type="button" className="btn btn-sm" onClick={() => update({ precisionSeed: randomSeed() })}>
                    Redraw
                </button>
            </div>
            {!standardError && (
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
            <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-1 font-mono text-sm">
                    <strong>n = {compact(n)}</strong>
                    <span className="text-xs text-ink-2">{values.length.toLocaleString('en-US')} samples</span>
                </div>
                <DotPile
                    values={values}
                    received={values.length}
                    total={scale ? COMPARISON_DRAWS : Math.max(1, values.length)}
                    shown={values.length}
                    height={standardError ? 345 : 300}
                    showLatest={!standardError}
                    showTooltip={!standardError}
                    center={0}
                    domain={scale?.domain ?? domain}
                    densityScale={scale}
                    resolution={KM / n}
                    curve={curve}
                    bands={bands}
                    markers={[{ tone: 'gold', value: moments.mean, label: 'μ = ' + distance.format(moments.mean, 4) }]}
                    unit={distance.symbol}
                    digits={3}
                    format={(v, digits) => distance.format(v, Math.max(2, digits))}
                    item={{ one: 'sample mean', many: 'samples' }}
                    redrawKey={String(dark)}
                    description={
                        `Sample means for ${n} cats, population mean ${distance.format(moments.mean, 4)}` +
                        (standardError && curve
                            ? ', approximate normal curve coverage'
                            : standardError
                              ? ''
                              : `, shaded within ${multiple} SE of the population mean`)
                    }
                />
                <div className="flex flex-col gap-2 rounded-2xl bg-paper-2 p-3 text-center text-sm">
                    {standardError ? (
                        <div className={row + ' gap-x-5 text-ink-2'}>
                            <span>
                                <LessonText as="span" name="cat-precision-sd">
                                    SD of sample means
                                </LessonText>{' '}
                                <strong className="font-mono whitespace-nowrap text-ink">
                                    {sd === undefined ? '—' : distance.format(sd, 4)}
                                </strong>
                            </span>
                            <span>
                                SE = σ/√{n} ={' '}
                                <strong className="font-mono whitespace-nowrap text-ink">
                                    {distance.format(band.se, 4)}
                                </strong>
                            </span>
                        </div>
                    ) : (
                        <>
                            <div className="font-mono">
                                μ ± {multiple} SE · {distance.format(band.lower, 4)} to {distance.format(band.upper, 4)}
                            </div>
                            <Percentages
                                observed={values.length ? band.inside / values.length : undefined}
                                multiple={multiple}
                                hasSpread={band.se > 0}
                            />
                        </>
                    )}
                </div>
            </div>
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
