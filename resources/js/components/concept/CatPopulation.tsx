import { PopulationChart } from '@/components/viz/PopulationChart';
import { useUnits } from '@/hooks/useUnits';
import { CAT_SHAPES, CAT_WEIGHTS, KM, MAX_KM, catPopulation } from '@/lib/catSampling';
import { measurement } from '@/lib/units';
import { LessonText } from './LessonText';

export const catAxis = {
    lo: -KM / 2,
    hi: MAX_KM + KM / 2,
    digits: 2,
    format: (value: number, places = 2) => String(+value.toFixed(places)),
};

interface PopulationProps {
    weights: number[];
    onChange?: (weights: number[]) => void;
    intro?: boolean;
    showPresets?: boolean;
    populations?: { label: string; weights: number[] }[];
    original?: number[];
    sample?: { values: ArrayLike<number>; average?: number };
}

export function PopulationEditor({
    weights,
    onChange,
    intro,
    showPresets,
    populations,
    sample,
    original = CAT_WEIGHTS,
}: PopulationProps) {
    const distance = measurement(useUnits(), 'km');
    const { moments, zero } = catPopulation(weights);
    const matches = (shape: number[]) => shape.every((height, i) => height === weights[i]);
    const restore = onChange && (
        <button className="btn btn-sm" type="button" disabled={matches(original)} onClick={() => onChange(original)}>
            Restore population
        </button>
    );
    return (
        <div className="flex min-w-0 flex-col gap-3 text-ink">
            <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <LessonText as="h3" name="cat-population" className="font-bold">
                        Population · <>{distance.symbol}</> per day
                    </LessonText>
                    <span className="font-mono text-xs text-ink-2">
                        {(100 * zero).toFixed(1)}% at 0 {distance.symbol}
                    </span>
                </div>
                {onChange && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <LessonText as="span" name="cat-draw" className="text-sm text-ink-2">
                            Drag across the graph to reshape the population or pick a shape.
                        </LessonText>
                        {!showPresets && !populations && restore}
                    </div>
                )}
            </div>
            {onChange && (showPresets || populations) && (
                <div role="group" aria-label="Population shape presets" className="flex flex-wrap items-center gap-1.5">
                    {(populations ?? CAT_SHAPES).map(({ label, weights: shape }) => (
                        <button
                            className="rounded-full border-2 border-rule bg-card px-3 py-1 text-sm font-semibold text-ink-2 hover:border-ink-3 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-card"
                            type="button"
                            key={label}
                            aria-pressed={matches(shape)}
                            onClick={() => onChange(shape)}
                        >
                            {label}
                        </button>
                    ))}
                    {!populations && restore}
                </div>
            )}
            <PopulationChart
                population={{ ...catAxis, format: distance.number }}
                discrete
                heights={weights}
                onChange={onChange}
                moments={moments}
                sample={sample}
                height={intro ? 280 : populations ? 135 : 175}
                description={`Daily distance outdoors per cat in ${distance.symbol}.${sample ? ' Each orange dot represents one sampled cat.' : ''}`}
            />
            {intro && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-xl border-2 border-ink bg-card px-3 py-1.5 font-mono text-sm text-ink-2 tabular-nums shadow-[2px_2px_0_var(--color-ink)]">
                        <div className="flex gap-2">
                            <dt>Mean μ</dt>
                            <dd className="text-ink">
                                {distance.value(moments.mean).toFixed(2)} {distance.symbol}
                            </dd>
                        </div>
                        <div className="flex gap-2">
                            <dt>SD σ</dt>
                            <dd className="text-ink">
                                {distance.value(moments.sd).toFixed(2)} {distance.symbol}
                            </dd>
                        </div>
                    </dl>
                </div>
            )}
        </div>
    );
}
