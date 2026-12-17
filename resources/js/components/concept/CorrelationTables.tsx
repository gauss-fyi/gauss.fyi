import { Tex } from '@/components/math/Tex';
import { association, catTable, editCount, initialCounts } from '@/lib/correlation';

interface Props {
    counts: number[];
    reverse: boolean;
    update: (change: { counts?: number[]; reverse?: boolean }) => void;
}

const format = (value: number) => value.toFixed(3).replace('-', '−');
const rows = ['Indoor only', 'Both', 'Outdoor only'];
const stepButton =
    'grid size-7 shrink-0 place-items-center rounded-full border border-ink-3 bg-card font-bold text-ink disabled:opacity-30';

function Count({ name, value, max, set }: { name: string; value: number; max: number; set: (value: number) => void }) {
    return (
        <div className="grid grid-cols-[1.75rem_2.5rem_1.75rem] items-center justify-center gap-1 @max-md:grid-cols-[1.75rem_1.75rem]">
            <button
                type="button"
                aria-label={`Remove one from ${name}`}
                className={stepButton}
                disabled={!value}
                onClick={() => set(value - 1)}
            >
                −
            </button>
            <input
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                aria-label={name}
                value={value}
                className="w-10 rounded-md bg-card py-1 text-center font-mono text-base font-bold text-ink [appearance:textfield] @max-md:order-first @max-md:col-span-2 @max-md:justify-self-center [&::-webkit-inner-spin-button]:appearance-none"
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => set(Math.min(max, Math.max(0, Math.round(Number(e.target.value)))))}
            />
            <button
                type="button"
                aria-label={`Add one to ${name}`}
                className={stepButton}
                disabled={value >= max}
                onClick={() => set(value + 1)}
            >
                +
            </button>
        </div>
    );
}

export function CatCounts({ counts, reverse, update, split = false }: Props & { split?: boolean }) {
    const table = catTable(counts, split, reverse);
    const { n, totals, columns, phi, v, expected } = association(table);
    const labels = split ? rows : ['Indoor only (0)', 'Goes outside (1)'];
    const codes = reverse ? ['Yes', 'No'] : ['No', 'Yes'];
    const [[a, b], [c, d]] = table;
    return (
        <div className="@container flex min-w-0 flex-col gap-3">
            <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm">
                <caption className="mb-1 font-semibold text-ink">Spayed or neutered?</caption>
                <thead>
                    <tr>
                        <th scope="col" className="w-[26%] text-left">
                            Where they live
                        </th>
                        {codes.map((code, j) => (
                            <th key={code} scope="col">
                                {code}
                                {!split && ` (${j})`}
                            </th>
                        ))}
                        <th scope="col" className="w-[14%]">
                            Total
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {table.map((row, i) => (
                        <tr key={labels[i]}>
                            <th scope="row" className="text-left font-medium leading-tight">
                                {labels[i]}
                            </th>
                            {row.map((value, j) => {
                                const col = reverse ? 1 - j : j;
                                const difference = value - expected[i][j];
                                return (
                                    <td
                                        key={j}
                                        className={`rounded-xl py-2 ${difference > 1e-10 ? 'bg-series-1/10' : difference < -1e-10 ? 'bg-series-2/10' : 'bg-paper-2'}`}
                                    >
                                        {!split && <div className="mb-1 font-mono text-xs">{'abcd'[2 * i + j]}</div>}
                                        <Count
                                            name={`${labels[i]}, ${codes[j]}`}
                                            value={value}
                                            max={!split && i === 1 ? 198 : 99}
                                            set={(next) => update({ counts: editCount(counts, split, i, col, next) })}
                                        />
                                    </td>
                                );
                            })}
                            <td className="font-mono">{totals[i]}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr className="font-mono">
                        <th scope="row" className="text-left font-sans">
                            Total
                        </th>
                        <td>{columns[0]}</td>
                        <td>{columns[1]}</td>
                        <td className="font-bold">{n}</td>
                    </tr>
                </tfoot>
            </table>
            <div className="flex flex-wrap justify-center gap-x-4 text-xs">
                <span className="flex items-center gap-1">
                    <span className="size-3 rounded-sm bg-series-1/30" /> Above expected
                </span>
                <span className="flex items-center gap-1">
                    <span className="size-3 rounded-sm bg-series-2/30" /> Below expected
                </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                {!split && (
                    <button type="button" className="btn btn-sm" onClick={() => update({ reverse: !reverse })}>
                        Reverse 0 and 1
                    </button>
                )}
                <button type="button" className="btn btn-sm" onClick={() => update({ counts: [8, 8, 4, 4, 4, 4] })}>
                    Equal proportions
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => update({ counts: initialCounts, reverse: false })}
                >
                    Reset
                </button>
            </div>
            <div className="rounded-2xl bg-paper-2 p-3 text-center">
                {v === null ? (
                    <output className="text-sm">
                        Undefined · We need observations in at least two rows and two columns.
                    </output>
                ) : (
                    <>
                        <output className="flex flex-wrap justify-center gap-x-6 font-mono text-lg font-bold text-ink">
                            {phi !== null && <span>φ = {format(phi)}</span>}
                            <span>V = {format(v)}</span>
                        </output>
                        {phi !== null && (
                            <Tex
                                display
                                className="overflow-x-auto text-sm"
                            >{String.raw`\phi=\frac{${a}\cdot ${d}-${b}\cdot ${c}}{\sqrt{${totals[0]}\cdot ${totals[1]}\cdot ${columns[0]}\cdot ${columns[1]}}}`}</Tex>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

export function ExpectedCounts({ counts, reverse }: Pick<Props, 'counts' | 'reverse'>) {
    const observed = catTable(counts, true, reverse);
    const { n, expected, chiSquare, v } = association(observed);
    if (v === null) return <output>V is undefined for these counts.</output>;
    return (
        <div className="min-w-0">
            <table className="w-full text-right text-sm">
                <caption className="mb-2 text-left font-semibold">Observed / expected counts</caption>
                <thead>
                    <tr>
                        <th className="text-left">Where they live</th>
                        <th>{reverse ? 'Yes' : 'No'}</th>
                        <th>{reverse ? 'No' : 'Yes'}</th>
                    </tr>
                </thead>
                <tbody>
                    {observed.map((row, i) => (
                        <tr className="border-t border-rule" key={rows[i]}>
                            <th scope="row" className="py-2 text-left font-medium">
                                {rows[i]}
                            </th>
                            {row.map((value, j) => (
                                <td key={j} className="font-mono">
                                    {value} / {expected[i][j].toFixed(2)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <Tex
                display
                className="overflow-x-auto"
            >{String.raw`V\approx\sqrt{\frac{${chiSquare.toFixed(3)}}{${n}\cdot1}}\approx ${v.toFixed(3)}`}</Tex>
        </div>
    );
}
