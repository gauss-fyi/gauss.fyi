import { Fragment, useEffect, useMemo, useState } from 'react';
import { Choices } from '@/components/controls/Choices';
import type { Alternative } from '@/lib/pValues';
import type { Stats } from '@/lib/stats';
import { ratioGrid, type RatioBin } from '@/lib/tRatioGrid';
import { createModuleWorker } from '@/lib/worker';
import workerUrl from '@/workers/tRatio.worker?worker&url';

const methods = ['Normal', 'Adjusted', 'Student’s t'];
const options = methods.map((label, i) => ({ key: String(i), label }));
const percent = (value: number) => (value > 0 && value < 0.00005 ? '<0.01' : (100 * value).toFixed(2)) + '%';
const points = (value: number) => (value > 0 && value < 0.0000001 ? '<0.00001' : (100 * value).toFixed(5));
type Grid = ReturnType<typeof ratioGrid>;
interface Props {
    df: number;
    seed: number;
    side: Alternative;
    alpha: number;
    normal: number;
    student: number;
    stats: Stats;
}
function label({ lo, hi }: RatioBin) {
    if (hi === Infinity) return '≥ ' + lo / 1000;
    if (lo === 0 && hi === 700) return '< 0.7';
    const digits = hi - lo === 1 ? 3 : hi - lo === 10 ? 2 : 1;
    return (lo / 1000).toFixed(digits) + '–' + (hi / 1000).toFixed(digits);
}
const col = (i: number, selected: number) =>
    (i === selected ? '' : '@max-[39rem]:hidden ') + (i === 1 ? 'bg-series-1/10 ' : '');
function BinRow({ bin, grid, selected, depth = 0 }: { bin: RatioBin; grid: Grid; selected: number; depth?: number }) {
    const [open, setOpen] = useState(false);
    const expandable = bin.hi - bin.lo > 1;
    const children = useMemo(() => (open ? grid.children(bin) : []), [grid, bin, open]);
    return (
        <>
            <tr
                className={
                    'relative border-t border-rule ' +
                    (expandable ? 'hover:bg-paper-2 ' : '') +
                    (open ? 'bg-paper-2 font-semibold text-ink' : depth ? 'bg-paper-2/40 text-ink-2' : '')
                }
            >
                <th scope="row" className="text-left font-medium">
                    {expandable ? (
                        <button
                            type="button"
                            aria-expanded={open}
                            className="flex min-h-10 w-full items-center gap-1 whitespace-nowrap text-left hover:underline after:absolute after:inset-0 after:z-10 after:cursor-pointer"
                            style={{ paddingLeft: Math.min(depth, 2) * 6 }}
                            onClick={() => setOpen(!open)}
                        >
                            <svg
                                width="10"
                                height="12"
                                viewBox="0 0 10 12"
                                aria-hidden="true"
                                className={open ? 'rotate-90' : ''}
                            >
                                <path d="m3 2 4 4-4 4" stroke="currentColor" strokeWidth="1.6" fill="none" />
                            </svg>
                            {label(bin)}
                        </button>
                    ) : (
                        <span className="block whitespace-nowrap border-l-2 border-rule py-2 pl-3 text-ink-2">
                            {label(bin)}
                        </span>
                    )}
                </th>
                <td>
                    {percent(bin.weight)}
                    <span className="block text-[10px] text-ink-2">{bin.count.toLocaleString('en-US')}</span>
                </td>
                <td className="@max-[19rem]:hidden">{bin.weightedRatio.toFixed(5)}</td>
                {bin.contributions.map((v, i) => (
                    <Fragment key={methods[i]}>
                        <td className={col(i, selected) + 'border-l border-rule'}>{percent(v / bin.weight)}</td>
                        <td className={col(i, selected)}>
                            <span className="relative inline-block min-w-full py-1">
                                {points(v)}
                                <span
                                    aria-hidden="true"
                                    className="absolute bottom-0 left-0 h-[3px] rounded-full bg-series-1/80"
                                    style={{ width: (v / grid.maxContribution) * 100 + '%' }}
                                />
                            </span>
                        </td>
                    </Fragment>
                ))}
            </tr>
            {children.map((child) => (
                <BinRow key={child.lo} bin={child} grid={grid} selected={selected} depth={depth + 1} />
            ))}
        </>
    );
}

// The parent keys this component by df and seed. Changing the test or alpha
// reuses the same marginal counts, including the currently expanded bins.
export function RatioTable({ df, seed, normal, student, side, alpha, stats }: Props) {
    const [selected, setSelected] = useState(1);
    const [data, setData] = useState<Float64Array>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const worker = createModuleWorker(workerUrl, 't-ratios');
        worker.onmessage = ({ data }: MessageEvent<Float64Array>) => {
            setData(data);
            worker.terminate();
        };
        worker.onerror = () => {
            worker.terminate();
            setFailed(true);
        };
        worker.postMessage({ df, seed });
        return () => worker.terminate();
    }, [df, seed]);
    const grid = useMemo(
        () => data && ratioGrid(data, normal, student, side === 'two-sided', alpha),
        [data, normal, student, side, alpha],
    );
    if (failed) return <div role="alert">Couldn’t simulate the ratios. Try Simulate again.</div>;
    if (!grid)
        return (
            <div role="status" className="py-8 text-center">
                Simulating 10,000,000 ratios…
            </div>
        );
    const { cutoffs, total } = grid;
    const exact = stats
        .t_cdf_grid(
            df,
            cutoffs.map((c) => -Math.abs(c)),
        )
        .map((p) => p * (side === 'two-sided' ? 2 : 1));
    const sign = side === 'two-sided' ? '±' : '';
    const fmt = (v: number) => sign + v.toFixed(5).replace('-0.00000', '0.00000').replace('-', '−');
    return (
        <div className="@container min-w-0 text-ink tabular-nums">
            <div className="mb-3 rounded-2xl bg-paper-2 px-2 py-3 text-center text-sm">
                <div className="font-semibold">Normal cutoff × mean σ/s</div>
                <div className="font-mono">
                    {fmt(normal)} × {total.weightedRatio.toFixed(5)} ≈ {fmt(cutoffs[1])}
                </div>
            </div>
            <div className="mb-2 flex justify-center @min-[39rem]:hidden [&_[role=radiogroup]]:justify-center [&_[role=radio]]:px-2 [&_[role=radio]]:text-xs">
                <Choices
                    label="Cutoff to compare"
                    selected={String(selected)}
                    options={options}
                    onSelect={(k) => setSelected(Number(k))}
                />
            </div>
            <div className="overflow-x-auto">
                <table
                    aria-label="Weighted rejection rates by ratio"
                    className="w-full text-right text-[11px] @min-[22rem]:text-xs [&_td]:px-1 [&_th]:px-1 [&_th]:py-1"
                >
                    <thead>
                        <tr>
                            <th scope="col" rowSpan={2} className="text-left">
                                σ/s
                            </th>
                            <th scope="col" rowSpan={2}>
                                Weight
                                <br />N
                            </th>
                            <th scope="col" rowSpan={2} className="@max-[19rem]:hidden">
                                Weighted
                                <br />
                                σ/s
                            </th>
                            {methods.map((name, i) => (
                                <th
                                    key={name}
                                    scope="colgroup"
                                    colSpan={2}
                                    className={col(i, selected) + 'border-l border-rule text-center'}
                                >
                                    {name}
                                    <br />
                                    {fmt(cutoffs[i])}
                                </th>
                            ))}
                        </tr>
                        <tr>
                            {methods.map((name, i) => (
                                <Fragment key={name}>
                                    <th scope="col" className={col(i, selected) + 'border-l border-rule'}>
                                        Rejected
                                        <br />
                                        in bin
                                    </th>
                                    <th scope="col" className={col(i, selected)}>
                                        Added
                                        <br />
                                        (pp)
                                    </th>
                                </Fragment>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {grid.rows.map((bin) => (
                            <BinRow key={bin.lo} bin={bin} grid={grid} selected={selected} />
                        ))}
                    </tbody>
                    <tfoot className="border-t-2 border-ink-2 font-semibold">
                        <tr>
                            <th scope="row" className="text-left">
                                Grid total
                            </th>
                            <td>100%</td>
                            <td className="@max-[19rem]:hidden">{total.weightedRatio.toFixed(5)}</td>
                            {total.contributions.map((v, i) => (
                                <td key={methods[i]} colSpan={2} className={col(i, selected)}>
                                    {(100 * v).toFixed(4)}%
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <th scope="row" colSpan={2} className="text-left">
                                Exact rate
                            </th>
                            <td className="@max-[19rem]:hidden" />
                            {methods.map((name, i) => (
                                <td key={name} colSpan={2} className={col(i, selected)}>
                                    {(100 * exact[i]).toFixed(4)}%
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>
            <div className="mt-4 flex flex-wrap justify-evenly gap-2 rounded-2xl bg-paper-2 px-2 py-3 text-center text-sm">
                <span>
                    Grid cutoff <strong>{fmt(grid.simulated)}</strong>
                </span>
                <span>
                    Exact t cutoff <strong>{fmt(student)}</strong>
                </span>
            </div>
        </div>
    );
}
