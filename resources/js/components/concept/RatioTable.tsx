import { useEffect, useMemo, useState } from 'react';
import type { Alternative } from '@/lib/pValues';
import { ratioGrid, type RatioBin } from '@/lib/tRatioGrid';
import { createModuleWorker } from '@/lib/worker';
import workerUrl from '@/workers/tRatio.worker?worker&url';

const percent = (value: number) => (value > 0 && value < 0.00005 ? '<0.01' : (100 * value).toFixed(2)) + '%';
type Grid = ReturnType<typeof ratioGrid>;
interface Props {
    df: number;
    seed: number;
    side: Alternative;
    normal: number;
    student: number;
}
function label({ lo, hi }: RatioBin) {
    if (hi === Infinity) return '≥ ' + lo / 1000;
    if (lo === 0 && hi === 700) return '< 0.7';
    const digits = hi - lo === 1 ? 3 : hi - lo === 10 ? 2 : 1;
    return (lo / 1000).toFixed(digits) + '–' + (hi / 1000).toFixed(digits);
}
function BinRow({ bin, grid, depth = 0 }: { bin: RatioBin; grid: Grid; depth?: number }) {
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
                <td>{bin.mean.toFixed(5)}</td>
                <td className="bg-series-1/10">{bin.weightedRatio.toFixed(5)}</td>
            </tr>
            {children.map((child) => (
                <BinRow key={child.lo} bin={child} grid={grid} depth={depth + 1} />
            ))}
        </>
    );
}

// The parent keys this component by df and seed. Changing the test or alpha
// reuses the same simulated ratios, including the currently expanded bins.
export function RatioTable({ df, seed, normal, student, side }: Props) {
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
    const grid = useMemo(() => data && ratioGrid(data), [data]);
    if (failed) return <div role="alert">Couldn’t simulate the ratios. Try Simulate again.</div>;
    if (!grid)
        return (
            <div role="status" className="py-8 text-center">
                Simulating 10,000,000 ratios…
            </div>
        );
    const { total } = grid;
    const sign = side === 'two-sided' ? '±' : '';
    const fmt = (v: number) => sign + v.toFixed(5).replace('-0.00000', '0.00000').replace('-', '−');
    return (
        <div className="@container min-w-0 text-ink tabular-nums">
            <table
                aria-label="Weighted ratios by range"
                className="w-full text-right text-[11px] @min-[22rem]:text-sm [&_td]:px-0.5 [&_th]:px-0.5 [&_th]:py-1 @min-[25rem]:[&_td]:px-3 @min-[25rem]:[&_th]:px-3"
            >
                <thead>
                    <tr>
                        <th scope="col" className="text-left">
                            σ/s range
                        </th>
                        <th scope="col">
                            Weight
                            <br />N
                        </th>
                        <th scope="col">
                            Mean
                            <br />
                            σ/s
                        </th>
                        <th scope="col" className="bg-series-1/10">
                            Weighted
                            <br />
                            σ/s
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {grid.rows.map((bin) => (
                        <BinRow key={bin.lo} bin={bin} grid={grid} />
                    ))}
                </tbody>
                <tfoot className="border-t-2 border-ink-2 font-semibold">
                    <tr>
                        <th scope="row" className="text-left">
                            Total
                        </th>
                        <td>
                            100%
                            <span className="block text-[10px] text-ink-2">{total.count.toLocaleString('en-US')}</span>
                        </td>
                        <td>—</td>
                        <td className="bg-series-1/10">{total.weightedRatio.toFixed(5)}</td>
                    </tr>
                </tfoot>
            </table>
            <output className="mt-4 flex flex-col items-center gap-1 rounded-2xl bg-paper-2 px-2 py-3 text-center text-xs @min-[22rem]:text-sm">
                <span>Normal cutoff × weighted average of σ/s</span>
                <span className="font-mono">
                    {fmt(normal)} × {total.weightedRatio.toFixed(5)} ≈{' '}
                    <strong>{fmt(normal * total.weightedRatio)}</strong>
                </span>
                <span className="mt-1">
                    Exact t cutoff ({df} df) <strong className="font-mono">{fmt(student)}</strong>
                </span>
            </output>
        </div>
    );
}
