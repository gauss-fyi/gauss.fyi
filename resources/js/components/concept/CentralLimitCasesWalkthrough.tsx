import { useMemo, type ReactNode } from 'react';
import { Choices } from '@/components/controls/Choices';
import { SamplingComparison } from '@/components/viz/SamplingComparison';
import { useDraws } from '@/hooks/useSimulation';
import { useUnits } from '@/hooks/useUnits';
import { useStats } from '@/hooks/useStats';
import { CAT_WEIGHTS, KM, villageMoments } from '@/lib/catSampling';
import {
    type caseState,
    eventCounts,
    eventProbability,
    schoolMeans,
    sizes,
    villageScores,
} from '@/lib/centralLimitCases';
import { randomSeed } from '@/lib/examples';
import { percent } from '@/lib/probability';
import { type Stats } from '@/lib/stats';
import { studentMeanInterval } from '@/lib/studentT';
import { measurement } from '@/lib/units';
import { MeanSummary, SampleCount } from './CentralLimitComparisons';
import { Walkthrough } from './Walkthrough';

type State = ReturnType<typeof caseState>;
interface Props {
    state: State;
    seed: number;
    update: (patch: Partial<State>) => void;
    redraw: () => void;
}
type Loaded = Props & { stats: Stats };
const number = (value: number) => value.toLocaleString('en-US');
const row = 'flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink';

function Setting({
    name,
    label,
    state,
    update,
}: Pick<Props, 'state' | 'update'> & { name: keyof typeof sizes; label: string }) {
    return (
        <div className={row}>
            {label}
            <Choices
                label={label}
                options={sizes[name].map((value) => ({ key: String(value), label: number(value) }))}
                selected={String(state[name])}
                onSelect={(value) => update({ [name]: Number(value) })}
            />
        </div>
    );
}

function Experiment({
    label,
    children,
    readings,
    summary,
    redraw,
    error,
}: {
    label?: string;
    children: ReactNode;
    readings: [string, string][];
    summary?: ReactNode;
    redraw: () => void;
    error?: string;
}) {
    return (
        <div
            role={label ? 'group' : undefined}
            aria-label={label}
            className="flex min-w-0 flex-col gap-3 py-2 text-ink"
        >
            {children}
            {error && <div role="alert">{error}</div>}
            <dl
                className="flex flex-wrap justify-evenly gap-3 rounded-2xl bg-paper-2 p-3 text-center text-sm"
                aria-live="polite"
            >
                {readings.map(([name, value]) => (
                    <div key={name}>
                        <dt className="text-ink-2">{name}</dt>
                        <dd className="mt-1 font-mono text-base font-bold">{value}</dd>
                    </div>
                ))}
            </dl>
            {summary}
            <button className="btn btn-sm self-center" type="button" onClick={redraw}>
                Simulate again
            </button>
        </div>
    );
}

export function Village({ state, seed, update, stats }: Loaded) {
    const draw = (changes: Partial<State> = {}) => update({ ...changes, villageSeed: randomSeed() });
    const { village: n, estimated } = state;
    const distance = measurement(useUnits(), 'km');
    const { values, received, done, error } = useDraws(
        { kind: 'cat-statistic', statistic: 'interval', weights: CAT_WEIGHTS, sampleSize: n },
        state.villageCount,
        state.villageSeed ?? seed,
    );
    // Each true-SE bin spans a whole number of possible sample means on the village distance grid.
    const spacing = KM / (villageMoments.sd * Math.sqrt(n));
    const binWidth = estimated ? 0.2 : Math.round(0.2 / spacing) * spacing;
    const halfBins = Math.round(5 / binWidth);
    const limit = halfBins * binWidth;
    const critical = estimated ? studentMeanInterval(stats, 0, 1, n, 95).critical : 1.96;
    const result = useMemo(
        () => villageScores(values.subarray(0, received * 2), n, estimated, critical),
        [values, received, n, estimated, critical],
    );
    const share = (count: number) => (received ? percent(count / received) : '—');
    return (
        <Experiment
            label="Cat village"
            summary={
                result.average !== null && (
                    <MeanSummary
                        population={distance.value(villageMoments.mean)}
                        average={distance.value(result.average)}
                        unit={distance.symbol}
                    />
                )
            }
            redraw={() => draw()}
            error={error}
            readings={[
                [estimated ? 'Interval below μ' : 'Below −1.96', share(result.below)],
                [estimated ? 'Coverage' : 'Between cutoffs', share(received - result.below - result.above)],
                [estimated ? 'Interval above μ' : 'Above +1.96', share(result.above)],
            ]}
        >
            <Setting name="village" label="Sample size" state={state} update={draw} />
            <SampleCount count={state.villageCount} select={(villageCount) => draw({ villageCount })} />
            <div className={row}>
                <Choices
                    label="Standard error"
                    selected={estimated ? 'estimated' : 'true'}
                    onSelect={(key) => update({ estimated: key === 'estimated' })}
                    options={[
                        { key: 'true', label: 'True SE' },
                        { key: 'estimated', label: 'Estimated SE' },
                    ]}
                />
            </div>
            <SamplingComparison
                values={result.values}
                domain={[-limit, limit]}
                bins={2 * halfBins}
                label={estimated ? 't-statistic' : 'Standardized sample mean'}
                reference={estimated ? 't-distribution · df = ' + (n - 1) : 'Standard normal'}
                cdf={(xs) => (estimated ? stats.t_cdf_grid(n - 1, xs) : stats.normal_cdf_grid(xs))}
                estimateDensity={done ? stats.kernel_density : undefined}
                cutoffs={critical}
            />
            {received > result.values.length && (
                <span className="text-center text-xs text-ink-2">
                    Undefined t (SE = 0) · {received - result.values.length}
                </span>
            )}
        </Experiment>
    );
}

export function RareEvents({ state, update, stats }: Loaded) {
    const { rare: n, rareCount, rareSeed: seed } = state;
    const draw = (changes: Partial<State>) => update({ ...changes, rareSeed: randomSeed() });
    const values = useMemo(() => eventCounts(n, seed, rareCount), [n, seed, rareCount]);
    const mean = n * eventProbability;
    const sd = Math.sqrt(mean * (1 - eventProbability));
    const scores = useMemo(() => values.map((k) => (k - mean) / sd), [values, mean, sd]);
    // With only 30 trials, even a single event is over five standard errors above the mean.
    const upper = Math.max(4, Math.ceil((1 - mean) / sd));
    let empty = 0;
    let events = 0;
    for (const k of values) {
        if (k === 0) empty++;
        events += k;
    }
    return (
        <Experiment
            label="Binomial example"
            summary={<MeanSummary population={eventProbability} average={events / (n * values.length)} digits={7} />}
            redraw={() => draw({})}
            readings={[
                ['Expected count', number(mean)],
                ['No events', percent(empty / values.length)],
                ['Exact P(0)', percent((1 - eventProbability) ** n)],
            ]}
        >
            <Setting name="rare" label="Trials per sample" state={state} update={draw} />
            <SampleCount count={rareCount} select={(rareCount) => draw({ rareCount })} />
            <SamplingComparison
                values={scores}
                domain={[-4 - 1 / 12, upper + 1 / 12]}
                bins={(upper + 4) * 6 + 1}
                label="Standardized sample proportion"
                reference="Standard normal"
                cdf={(xs) => stats.normal_cdf_grid(xs)}
                estimateDensity={stats.kernel_density}
                cutoffs={1.96}
            />
        </Experiment>
    );
}

export function Cauchy({ state, seed, update, redraw }: Props) {
    const { values, received, error } = useDraws({ kind: 'cauchy-means', sampleSize: state.cauchy }, 5000, seed);
    const means = values.subarray(0, received);
    const inside = means.reduce((acc, x) => acc + Number(Math.abs(x) <= 1), 0);
    return (
        <Experiment
            redraw={redraw}
            error={error}
            readings={[
                ['Means between −1 and 1', received ? percent(inside / received) : '—'],
                ['Theoretical share', '50%'],
            ]}
        >
            <Setting name="cauchy" label="Sample size" state={state} update={update} />
            <SamplingComparison
                values={means}
                domain={[-6, 6]}
                bins={60}
                label="Sample mean"
                reference="Standard Cauchy"
                cdf={(xs) => Float64Array.from(xs, (x) => 0.5 + Math.atan(x) / Math.PI)}
                cutoffs={1}
            />
        </Experiment>
    );
}

export function Groups({ state, seed, update, redraw, stats }: Loaded) {
    const { schools, students, correlation, adjusted } = state;
    const result = useMemo(
        () => schoolMeans(schools, students, correlation, seed, 10000),
        [schools, students, correlation, seed],
    );
    const se = adjusted ? result.actual : result.independent;
    const edge = 4 * result.actual;
    return (
        <Experiment
            redraw={redraw}
            readings={[
                ['Total students', number(schools * students)],
                ['SE assuming independence', result.independent.toFixed(3)],
                ['SE with groups', result.actual.toFixed(3)],
                ['SD of sample means', result.observed.toFixed(3)],
            ]}
        >
            <Setting name="schools" label="Schools" state={state} update={update} />
            <Setting name="students" label="Students per school" state={state} update={update} />
            <Setting name="correlation" label="Within-school correlation" state={state} update={update} />
            <div className={row}>
                <Choices
                    label="Reference curve"
                    selected={adjusted ? 'groups' : 'independent'}
                    onSelect={(key) => update({ adjusted: key === 'groups' })}
                    options={[
                        { key: 'independent', label: 'Assume independence' },
                        { key: 'groups', label: 'Account for groups' },
                    ]}
                />
            </div>
            <SamplingComparison
                values={result.means}
                domain={[-edge, edge]}
                bins={61}
                label="Sample mean"
                reference={'Normal · SE = ' + se.toFixed(3)}
                cdf={(xs) => stats.normal_cdf_grid(xs.map((x) => x / se))}
            />
        </Experiment>
    );
}

export function CentralLimitCasesWalkthrough(props: Props) {
    const stats = useStats();
    const { state, update } = props;
    return (
        <Walkthrough
            current={state.step}
            onChange={(step) => update({ step })}
            steps={[
                {
                    anchor: 'skewed-populations',
                    label: 'Skewed populations',
                    title: 'How large a sample do we need?',
                    figure: null,
                    slots: {
                        village: stats && <Village {...props} stats={stats} />,
                        rare: stats && <RareEvents {...props} stats={stats} />,
                    },
                },
                {
                    anchor: 'heavy-tails',
                    label: 'Heavy tails',
                    title: 'What if the population has no finite variance?',
                    figure: null,
                    slots: { cauchy: <Cauchy {...props} /> },
                },
                {
                    anchor: 'dependent-observations',
                    label: 'Dependent observations',
                    title: 'What if observations within a group are correlated?',
                    figure: null,
                    slots: { groups: stats && <Groups {...props} stats={stats} /> },
                },
            ]}
        />
    );
}
