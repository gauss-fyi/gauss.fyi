import { useId, useMemo, useState } from 'react';
import { line } from 'd3-shape';
import { Tex } from '@/components/math/Tex';
import { grid } from '@/components/viz/chart';
import { cutoffs, tailAreas } from '@/components/viz/StudentPlot';
import type { Stats } from '@/lib/stats';
import { Choices } from '@/components/controls/Choices';
import { HOLD_ERROR, HOLD_T, HOLD_Z, ratioChange, type StudentProps } from '@/lib/studentT';

type Props = StudentProps & { stats: Stats };
const dfs = [4, 5, 10, 25, 50, 100];
const formatPercent = (p: number) => (p < 0.0001 ? '<0.01%' : (100 * p).toFixed(2) + '%');
const relativeSD = (error: number) =>
    error > 0 ? error + '% bigger than σ' : error === 0 ? 'equal to σ' : 100 + error + '% of σ';
const sdRange = (error: number) =>
    error === 0 ? 'at or below σ' : relativeSD(error) + (error < 0 ? ' or less' : ' or more');
const selected = 'aria-pressed:bg-series-1/10 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-series-1';
const score = (value: number) => Number(value.toFixed(10));
const display = (value: number) => String(Number(value.toFixed(4)));

export function ratioSlots({ ratioZ: z, sdError }: StudentProps['state']) {
    const ratio = (100 + sdError) / 100;
    const t = score(z / ratio);
    const sign = score(Number(display(z)) / ratio) === Number(display(t)) ? '=' : '\\approx ';
    const substitution = display(z) + '\\times\\frac{\\sigma}{' + (ratio === 1 ? '' : ratio) + '\\sigma}';
    const factor = sdError === -25 ? '\\frac{4}{3}' : sdError === 50 ? '\\frac{2}{3}' : '\\frac{1}{' + ratio + '}';
    const result = display(z) + '\\times ' + factor + sign + display(t) + '.';
    const zSign = Number(display(z)) === score(z) ? '=' : '\\approx ';
    return {
        zScore: <Tex>{'z' + zSign + display(z)}</Tex>,
        relativeSD: relativeSD(sdError),
        sampleSD: <Tex>{'s=' + (ratio === 1 ? '' : ratio) + '\\sigma'}</Tex>,
        ratioCalculation: (
            <div className="text-ink" aria-label="Worked t calculation">
                <Tex className="max-sm:hidden" display>
                    {'t' + zSign + substitution + zSign + result}
                </Tex>
                <Tex className="sm:hidden text-sm" display>
                    {'\\begin{aligned}t&' + zSign + substitution + '\\\\[4pt]&' + zSign + result + '\\end{aligned}'}
                </Tex>
            </div>
        ),
        position: Math.abs(t) > 1.96 ? 'outside' : Math.abs(t) === 1.96 ? 'on one of' : 'between',
    };
}

const choices = [
    { key: String(HOLD_T), label: 't' },
    { key: String(HOLD_Z), label: 'z' },
    { key: String(HOLD_ERROR), label: 'SD error' },
];

function RatioControls({ state, update }: StudentProps) {
    return (
        <div className="flex flex-col gap-3 rounded-2xl bg-paper-2 p-3 text-sm font-semibold text-ink-2 sm:px-5">
            <div className="flex flex-wrap items-center justify-center gap-2">
                Hold fixed
                <Choices
                    label="Hold fixed"
                    options={choices}
                    selected={String(state.heldRatio)}
                    onSelect={(key) => update({ heldRatio: Number(key) })}
                />
            </div>
            <RatioSliders key={state.heldRatio} state={state} update={update} />
        </div>
    );
}

function RatioSliders({ state, update }: StudentProps) {
    const { sdError, ratioZ: z, heldRatio: hold } = state;
    const ratio = (100 + sdError) / 100;
    const t = score(z / ratio);
    // Keep the range stable during a drag. Changing the fixed value remounts the controls.
    const [limit] = useState(() => Math.max(3, Math.ceil(Math.abs(z))));
    const tLimit = hold === HOLD_T ? Math.max(3, Math.ceil(Math.abs(t))) : limit / ratio;
    const sliders = [
        { key: HOLD_Z, name: 'z', label: 'z', value: z, ends: hold === HOLD_T ? [t * 0.5, t * 1.5] : [-limit, limit] },
        {
            key: HOLD_ERROR,
            name: 'SD error',
            label: sdError === 0 ? 'SD error' : sdError > 0 ? 'Overestimate σ by' : 'Underestimate σ by',
            value: sdError,
            ends: [-50, 50],
        },
        {
            key: HOLD_T,
            name: 't',
            label: 't',
            value: t,
            ends: hold === HOLD_Z ? [z / 1.5, z / 0.5] : [-tLimit, tLimit],
        },
    ];
    return sliders.map(({ key, name, label, value, ends }) => {
        const disabled = key === hold || ends[0] === ends[1];
        const formatted = key === HOLD_ERROR ? Math.abs(sdError) + '%' : display(value).replace('-', '−');
        return (
            <label key={key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 sm:grid-cols-[10rem_1fr_5rem]">
                <span>{key === HOLD_ERROR ? label : <Tex>{name}</Tex>}</span>
                <input
                    type="range"
                    aria-label={name}
                    aria-valuetext={key === HOLD_ERROR ? relativeSD(sdError) : formatted}
                    min={Math.min(...ends)}
                    max={Math.max(...ends)}
                    step={key === HOLD_ERROR ? 1 : 'any'}
                    value={value}
                    className="h-6 w-full min-w-0 accent-series-1 disabled:opacity-50 max-sm:col-span-full max-sm:row-start-2"
                    disabled={disabled}
                    onChange={(e) => {
                        const next = Number(e.target.value);
                        update(ratioChange(state, key, hold === HOLD_ERROR ? Number(next.toFixed(2)) : next));
                    }}
                    onKeyDown={(e) => {
                        if (key === HOLD_ERROR) return;
                        const direction = ['ArrowRight', 'ArrowUp'].includes(e.key)
                            ? 1
                            : ['ArrowLeft', 'ArrowDown'].includes(e.key)
                              ? -1
                              : 0;
                        if (!direction) return;
                        e.preventDefault();
                        if (hold === HOLD_ERROR) {
                            const next = Math.max(ends[0], Math.min(ends[1], value + direction * 0.01));
                            update(ratioChange(state, key, next));
                        } else {
                            update(ratioChange(state, HOLD_ERROR, sdError + direction * Math.sign(ends[1] - ends[0])));
                        }
                    }}
                />
                <span className="text-right font-mono tabular-nums text-ink">{formatted}</span>
            </label>
        );
    });
}

export function RatioTable({ state, update }: StudentProps) {
    const { ratioZ: z, sdError, heldRatio } = state;
    const errors = [-50, -25, 0, 25, 50];
    if (!errors.includes(sdError)) errors.push(sdError);
    return (
        <>
            <RatioControls state={state} update={update} />
            <table
                aria-label="Effect of an error in the sample SD"
                className="w-full text-right text-xs tabular-nums sm:text-sm"
            >
                <thead className="text-ink">
                    <tr>
                        <th className="py-2 text-left" scope="col">
                            <Tex>s</Tex>
                        </th>
                        <th scope="col">
                            <Tex>{'\\sigma/s'}</Tex>
                        </th>
                        <th scope="col">
                            <Tex className="hidden min-[450px]:inline">{'t=' + display(z) + '\\times\\sigma/s'}</Tex>
                            <Tex className="min-[450px]:hidden">t</Tex>
                        </th>
                        <th scope="col" className="whitespace-nowrap">
                            <Tex>{'|t|>1.96'}</Tex>?
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {errors
                        .sort((a, b) => a - b)
                        .map((error) => {
                            const multiplier = 100 / (100 + error);
                            const t = score(z * multiplier);
                            const active = error === sdError;
                            return (
                                <tr
                                    key={error}
                                    aria-current={active}
                                    className={
                                        'border-t border-rule ' + (active ? 'bg-series-1/10 font-bold text-ink' : '')
                                    }
                                >
                                    <th scope="row" className="py-1 text-left font-medium">
                                        <button
                                            type="button"
                                            className={
                                                'rounded-lg border border-rule px-1.5 py-2 text-left enabled:hover:bg-paper-2 disabled:border-transparent min-[450px]:px-2 ' +
                                                selected
                                            }
                                            aria-pressed={active}
                                            disabled={heldRatio === HOLD_ERROR}
                                            onClick={() => update(ratioChange(state, HOLD_ERROR, error))}
                                        >
                                            {relativeSD(error)}
                                        </button>
                                    </th>
                                    <td>{multiplier.toFixed(2)}</td>
                                    <td className="pl-2">
                                        {Math.abs(Math.abs(t) - 1.96) < 0.005 ? display(t) : t.toFixed(2)}
                                    </td>
                                    <td className="pr-1">{Math.abs(t) > 1.96 ? 'Yes' : 'No'}</td>
                                </tr>
                            );
                        })}
                </tbody>
            </table>
        </>
    );
}

export function MissFrequencies({ state, update, stats }: Props) {
    const { criticalN, sdError } = state;
    const ratio = (100 + sdError) / 100;
    const df = criticalN - 1;
    const values = useMemo(() => {
        const columns = dfs.includes(df) ? dfs : [...dfs, df].sort((a, b) => a - b);
        return columns.map((d) => ({ d, probability: stats.sample_sd_miss(d, ratio, [])[0] }));
    }, [df, ratio, stats]);
    return (
        <figure aria-label="Probability of a sample SD error by degrees of freedom">
            <figcaption className="mb-3 text-center font-semibold text-ink">
                Probability that <Tex>s</Tex> is {sdRange(sdError)}
            </figcaption>
            <div className="flex min-h-36 gap-0.5 text-center text-[10px] tabular-nums min-[460px]:gap-2 min-[460px]:text-xs sm:text-sm">
                {values.map(({ d, probability }) => (
                    <button
                        type="button"
                        key={d}
                        aria-label={'df ' + d + ', ' + formatPercent(probability)}
                        aria-pressed={d === df}
                        className={
                            'flex min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-lg py-2 hover:bg-paper-2 ' +
                            selected
                        }
                        onClick={() => {
                            if (d !== df) update({ criticalN: d + 1, count: 0 });
                        }}
                    >
                        <strong>{formatPercent(probability)}</strong>
                        <span
                            className="w-2/3 rounded-t-sm bg-series-1"
                            style={{ height: Math.max(1, probability * 222) }}
                        />
                        <span className="w-full border-t border-rule pt-1">df {d}</span>
                    </button>
                ))}
            </div>
        </figure>
    );
}

export function ChiSquareMiss({ state, stats }: Props) {
    const id = useId();
    const df = state.criticalN - 1;
    const ratio = (100 + state.sdError) / 100;
    const low = ratio <= 1;
    const q = Number((df * ratio ** 2).toFixed(4));
    const probability = formatPercent(stats.sample_sd_miss(df, ratio, [])[0]);
    const edge = Math.max(df * 2.4, df + 5 * Math.sqrt(2 * df) + 4);
    const bound = 12 + (336 * q) / edge;
    const xs = grid(0, edge, 481);
    // The density is unbounded at zero with one degree of freedom.
    const ys = stats.chi_square_pdf_grid(
        df,
        xs.map((x) => Math.max(x, edge / 960)),
    );
    const peak = Math.max(...ys);
    const curve = line<number>()
        .x((x) => 12 + (336 * x) / edge)
        .y((_, i) => 124 - (100 * ys[i]) / peak)(xs);
    const sign = low ? '≤' : '≥';
    return (
        <figure className="text-center">
            <Tex display>{df + '\\times ' + ratio + '^2=' + q}</Tex>
            <svg
                viewBox="0 0 360 150"
                className="mx-auto w-full max-w-md"
                role="img"
                aria-label={'Chi-square distribution with ' + df + ' df, P(Q ' + sign + ' ' + q + ') = ' + probability}
            >
                <defs>
                    <clipPath id={id}>
                        <rect x={low ? 12 : bound} width={low ? bound - 12 : 348 - bound} height={124} />
                    </clipPath>
                </defs>
                <path d={curve + 'L348,124H12Z'} clipPath={'url(#' + id + ')'} className="fill-series-1/50" />
                <path d={curve ?? ''} fill="none" strokeWidth={2.5} className="stroke-ink" />
                <path d="M12 124H348" strokeWidth={1.5} className="stroke-ink" />
                <line
                    x1={bound}
                    x2={bound}
                    y1={13}
                    y2={124}
                    strokeDasharray="4 3"
                    strokeWidth={2}
                    className="stroke-series-1"
                />
                <g className="fill-ink font-mono text-xs">
                    {bound > 49 && (
                        <text x={12} y={143} textAnchor="middle">
                            0
                        </text>
                    )}
                    <text x={Math.max(24, bound)} y={143} textAnchor="middle">
                        {q}
                    </text>
                    <text x={bound < 180 ? 348 : 12} y={12} textAnchor={bound < 180 ? 'end' : 'start'}>
                        χ² · {df} df
                    </text>
                </g>
            </svg>
            <figcaption className="font-mono text-sm text-ink">
                P(s/σ {sign} {ratio}) = P(Q {sign} {q}) = <strong>{probability}</strong>
            </figcaption>
        </figure>
    );
}

export function RejectionCounts({ state, stats }: Props) {
    const { criticalN, sdError } = state;
    const df = criticalN - 1;
    const critical = cutoffs(stats, df)[1];
    const samples = 10000;
    const counts = useMemo(
        () => stats.sample_sd_miss(df, (100 + sdError) / 100, [1.96, critical]).map((p) => Math.round(samples * p)),
        [stats, df, sdError, critical],
    );
    const totals = [samples, Math.round(samples * tailAreas(stats, df, 1.96)[1]), samples * 0.05];
    return (
        <table
            aria-label="Expected rejections by sample SD error"
            className="w-full text-right text-xs tabular-nums sm:text-sm"
        >
            <caption className="mb-2 text-sm font-semibold text-ink">
                Expected rejections in 10,000 samples of {criticalN} cats (rounded)
            </caption>
            <thead className="text-ink">
                <tr>
                    <th scope="col" className="py-2 text-left">
                        <Tex>s</Tex>
                    </th>
                    <th scope="col" className="px-2">
                        Samples
                    </th>
                    <th scope="col">
                        Normal
                        <br />
                        ±1.96
                    </th>
                    <th scope="col" className="pl-2">
                        <span className="hidden min-[400px]:inline">Student’s </span>
                        <Tex>t</Tex>
                        <br />±{critical.toFixed(3)}
                    </th>
                </tr>
            </thead>
            <tbody>
                {[sdRange(sdError), 'All others', 'Total'].map((label, i) => (
                    <tr
                        key={label}
                        className={i === 2 ? 'border-t-2 border-ink-3 font-bold text-ink' : 'border-t border-rule'}
                    >
                        <th scope="row" className="py-2 text-left">
                            {label}
                        </th>
                        {totals.map((total, k) => (
                            <td key={k} className={k === 2 ? 'bg-series-1/10 px-1' : ''}>
                                {(i === 0 ? counts[k] : i === 1 ? total - counts[k] : total).toLocaleString('en-US')}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
            <tfoot className="font-bold text-ink">
                <tr>
                    <th scope="row" colSpan={2} className="py-2 text-left">
                        Rejection rate
                    </th>
                    <td>{formatPercent(totals[1] / samples)}</td>
                    <td className="bg-series-1/10 px-1">5.00%</td>
                </tr>
            </tfoot>
        </table>
    );
}
