import { useMemo, type ReactNode } from 'react';
import { Choices } from '@/components/controls/Choices';
import { SamplingComparison } from '@/components/viz/SamplingComparison';
import { useDraws } from '@/hooks/useSimulation';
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
    children,
    readings,
    redraw,
    error,
}: {
    children: ReactNode;
    readings: [string, string][];
    redraw: () => void;
    error?: string;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-3 py-2 text-ink">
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
            <button className="btn btn-sm self-center" type="button" onClick={redraw}>
                Simulate again
            </button>
        </div>
    );
}

function Village({ state, seed, update, redraw, stats }: Loaded) {
    const { village: n, estimated } = state;
    const { values, received, error } = useDraws(
        { kind: 'cat-statistic', statistic: 'interval', weights: CAT_WEIGHTS, sampleSize: n },
        100_000,
        seed,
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
            redraw={redraw}
            error={error}
            readings={[
                [estimated ? 'Interval below μ' : 'Below −1.96', share(result.below)],
                [estimated ? 'Coverage' : 'Between cutoffs', share(received - result.below - result.above)],
                [estimated ? 'Interval above μ' : 'Above +1.96', share(result.above)],
            ]}
        >
            <Setting name="village" label="Sample size" state={state} update={update} />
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

function RareEvents({ state, seed, update, redraw, stats }: Loaded) {
    const n = state.rare;
    const values = useMemo(() => eventCounts(n, seed, 10000), [n, seed]);
    const mean = n * eventProbability;
    const sd = Math.sqrt(mean * (1 - eventProbability));
    const low = Math.floor(mean - 4 * sd) - 0.5;
    const high = Math.ceil(mean + 5 * sd) + 0.5;
    const empty = values.reduce((acc, value) => acc + Number(value === 0), 0);
    return (
        <Experiment
            redraw={redraw}
            readings={[
                ['Expected count', number(mean)],
                ['No events', percent(empty / values.length)],
                ['Exact P(0)', percent((1 - eventProbability) ** n)],
            ]}
        >
            <Setting name="rare" label="Trials per sample" state={state} update={update} />
            <SamplingComparison
                values={values}
                domain={[low, high]}
                bins={high - low}
                label="Number of events"
                discrete
                reference="Normal approximation"
                cdf={(xs) => stats.normal_cdf_grid(xs.map((x) => (x - mean) / sd))}
            />
        </Experiment>
    );
}

function Cauchy({ state, seed, update, redraw }: Props) {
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

function Groups({ state, seed, update, redraw, stats }: Loaded) {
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
                        rare: stats && (
                            <RareEvents
                                {...props}
                                seed={state.rareSeed}
                                redraw={() => update({ rareSeed: randomSeed() })}
                                stats={stats}
                            />
                        ),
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
