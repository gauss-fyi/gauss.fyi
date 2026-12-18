import { useSyncExternalStore } from 'react';
import { isDark, subscribeToTheme } from '@/lib/theme';
import { Tex } from '@/components/math/Tex';
import { useUnits } from '@/hooks/useUnits';
import { fraction } from '@/lib/fraction';
import { measurement } from '@/lib/units';
import {
    type CatCells,
    type Pair,
    pearsonCalculation,
    association,
    catTable,
    catsForCounts,
    editCount,
    initialCats,
} from '@/lib/correlation';

interface Props {
    cats: CatCells;
    counts: number[];
    reverse: boolean;
    update: (change: { cats?: CatCells; reverse?: boolean }) => void;
}

const format = (value: number) => value.toFixed(3).replace('-', '−');
const residences = ['Indoor only', 'Both', 'Outdoor only'];
const stepButton =
    'grid size-7 shrink-0 place-items-center rounded-full border border-ink-3 bg-card font-bold text-ink disabled:opacity-30 @max-sm:size-6';

function Count({ name, value, max, set }: { name: string; value: number; max: number; set: (value: number) => void }) {
    return (
        <div className="grid grid-cols-[1.75rem_2.5rem_1.75rem] items-center justify-center gap-1 @max-md:grid-cols-[1.75rem_1.75rem] @max-sm:grid-cols-2 @max-sm:justify-items-center @max-sm:gap-0.5">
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

const heightsCm = [22, 24, 23, 26, 25, 24, 27, 26, 28];

function CatControls({ cats, reverse, update, split = false }: Omit<Props, 'counts'> & { split?: boolean }) {
    const setCounts = (counts: number[]) => update({ cats: catsForCounts(cats, counts) });
    return (
        <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-sm" onClick={() => update({ reverse: !reverse })}>
                Reverse 0 and 1
            </button>
            <div className="flex gap-2">
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                        setCounts(split ? [3, 0, 0, 3, 0, 3] : reverse ? [0, 6, 2, 0, 1, 0] : [6, 0, 0, 2, 0, 1])
                    }
                >
                    {split ? 'V' : 'Phi'} = 1
                </button>
                <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setCounts(split ? [2, 1, 2, 1, 2, 1] : [4, 2, 1, 1, 1, 0])}
                >
                    {split ? 'V' : 'Phi'} = 0
                </button>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setCounts([1, 2, 1, 2, 1, 2])}>
                Equal proportions
            </button>
            <button type="button" className="btn btn-sm" onClick={() => update({ cats: initialCats, reverse: false })}>
                Reset
            </button>
        </div>
    );
}

export function CatData({
    cats,
    counts,
    reverse,
    update,
    pairs,
    unit,
    split = false,
}: Props & { pairs: Pair[]; unit: string; split?: boolean }) {
    const height = measurement(useUnits(), 'cm');
    const { phi, v, totals, columns } = association(catTable(counts, split, reverse));
    const coefficient = split ? v : phi;
    const move = (i: number, destination: number) => {
        const next = [...cats];
        next[i] = destination;
        update({ cats: next });
    };
    const measured = pairs.filter((_, i) => cats[i] != null);
    const totalWeight = measured.reduce((sum, pair) => sum + pair.x, 0);
    const totalHeight = heightsCm.reduce((sum, cm, i) => (cats[i] == null ? sum : sum + cm), 0);
    const checkbox = (i: number, label: string, checked: boolean, destination: number, inverted = false) => (
        <label className="inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 px-1">
            <input
                type="checkbox"
                className="size-6 cursor-pointer accent-series-1"
                aria-label={`Cat ${i + 1}, ${label}`}
                checked={checked}
                onChange={() => move(i, destination)}
            />
            <span className="font-mono">{Number(checked !== inverted)}</span>
        </label>
    );
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className="@container max-h-[26rem] overflow-auto">
                <table
                    aria-label="Individual cats"
                    className="w-full text-center text-xs text-ink sm:text-sm @max-xs:text-[11px] @max-xs:[&_th]:px-0"
                >
                    <thead className="sticky top-0 bg-card leading-tight">
                        <tr>
                            <th scope="col" className="pb-2 text-left">
                                Cat
                            </th>
                            <th scope="col" className="px-1 pb-2">
                                Height <span className="font-normal">({height.symbol})</span>
                            </th>
                            <th scope="col" className="px-1 pb-2">
                                Weight <span className="font-normal">({unit})</span>
                            </th>
                            <th scope="col" className="px-1 pb-2">
                                {split ? 'Where they live' : 'Goes outside'}
                            </th>
                            <th scope="col" className="px-1 pb-2">
                                Spayed or neutered
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {cats.map((cell, i) => {
                            if (cell === null) return null;
                            const outside = cell >= 2;
                            const fixed = cell % 2;
                            const outdoorCell = (initialCats[i] ?? 0) >= 4 ? 4 : 2;
                            return (
                                <tr key={i} className="border-t border-rule font-mono hover:bg-paper-2">
                                    <th scope="row" className="text-left text-ink-2">
                                        {i + 1}
                                    </th>
                                    <td>{heightsCm[i] === undefined ? '—' : height.value(heightsCm[i]).toFixed(1)}</td>
                                    <td>{pairs[i] ? decimal(pairs[i].x) : '—'}</td>
                                    <td>
                                        {split ? (
                                            <select
                                                aria-label={`Cat ${i + 1}, Where they live`}
                                                value={Math.floor(cell / 2)}
                                                onChange={(e) => move(i, Number(e.target.value) * 2 + fixed)}
                                                className="h-8 max-w-full cursor-pointer rounded-md border border-rule bg-card px-1 font-sans text-ink @max-xs:px-0"
                                            >
                                                {residences.map((name, j) => (
                                                    <option key={name} value={j}>
                                                        {name}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            checkbox(i, 'Goes outside', outside, outside ? fixed : outdoorCell + fixed)
                                        )}
                                    </td>
                                    <td>{checkbox(i, 'Spayed or neutered', Boolean(fixed), cell ^ 1, reverse)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    <tfoot className="sticky bottom-0 border-t-2 border-ink-3 bg-paper-2 font-mono font-bold">
                        <tr>
                            <th scope="row" className="py-2 text-left">
                                Sum
                            </th>
                            <td>{measured.length ? height.value(totalHeight).toFixed(1) : '—'}</td>
                            <td>{measured.length ? decimal(totalWeight) : '—'}</td>
                            <td>{split ? '—' : totals[1]}</td>
                            <td>{split ? totals[1] : columns[1]}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
            <CatControls cats={cats} reverse={reverse} update={update} split={split} />
            <output className="block text-center font-mono text-lg font-bold text-ink">
                {split ? 'V' : 'φ'} = {coefficient === null ? 'undefined' : format(coefficient)}
            </output>
        </div>
    );
}

const expectedCount = (value: number) => String(Number(value.toFixed(2)));

function Margin({ count, n }: { count: number; n: number }) {
    return (
        <td className="rounded-lg bg-paper-2 py-2 font-mono font-bold text-ink">
            {count}
            {n > 0 && (
                <span className="block text-[11px] font-normal text-ink-2 @md:text-xs">
                    {Number(((100 * count) / n).toFixed(1))}%
                </span>
            )}
        </td>
    );
}

export function CatCounts({ cats, counts, reverse, update, split = false }: Props & { split?: boolean }) {
    const table = catTable(counts, split, reverse);
    const { n, totals, columns, phi, v, expected } = association(table);
    const codes = reverse ? ['Yes', 'No'] : ['No', 'Yes'];
    const labels = split ? codes : ['Indoor only (0)', 'Goes outside (1)'];
    const headers = split ? residences : codes;
    return (
        <div className="@container flex min-w-0 flex-col gap-3">
            <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm @max-sm:border-spacing-0.5 @max-sm:text-[11px]">
                <caption className="mb-1 font-semibold text-ink">
                    {split ? 'Where they live' : 'Spayed or neutered?'}
                </caption>
                <thead>
                    <tr>
                        <th
                            scope="col"
                            className={
                                split ? 'w-[17%] text-left @max-xs:w-[21%] @max-xs:text-[10px]' : 'w-[24%] text-left'
                            }
                        >
                            {split ? 'Spayed or neutered?' : 'Where they live'}
                        </th>
                        {headers.map((code, j) => (
                            <th key={code} scope="col">
                                {code}
                                {!split && ` (${j})`}
                            </th>
                        ))}
                        <th scope="col" className={split ? 'w-[15%]' : 'w-[18%]'}>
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
                                const housing = split ? j : i;
                                const status = split ? i : j;
                                const difference = value - expected[i][j];
                                return (
                                    <td
                                        key={j}
                                        className={`relative rounded-xl py-2 ${difference > 1e-10 ? 'bg-series-1/10' : difference < -1e-10 ? 'bg-series-2/10' : 'bg-paper-2'}`}
                                    >
                                        <Tex className="absolute top-1 left-2 text-sm text-ink">
                                            {'abcdef'[headers.length * i + j]}
                                        </Tex>
                                        <div className="mb-1 text-xs @max-md:pt-4 @max-sm:text-[10px]">Observed:</div>
                                        <Count
                                            name={`${split ? residences[housing] : labels[housing]}, ${codes[status]}`}
                                            value={value}
                                            max={split ? columns[j] : totals[i]}
                                            set={(next) =>
                                                update({
                                                    cats: editCount(
                                                        cats,
                                                        split,
                                                        housing,
                                                        reverse ? 1 - status : status,
                                                        next - value,
                                                    ),
                                                })
                                            }
                                        />
                                        <div className="mt-2 text-xs @max-sm:text-[10px] @max-md:[&>span]:block">
                                            Expected: <span className="font-mono">{expectedCount(expected[i][j])}</span>
                                        </div>
                                    </td>
                                );
                            })}
                            <Margin count={totals[i]} n={n} />
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr className="font-mono">
                        <th scope="row" className="text-left font-sans">
                            Total
                        </th>
                        {columns.map((count, j) => (
                            <Margin key={j} count={count} n={n} />
                        ))}
                        <Margin count={n} n={n} />
                    </tr>
                </tfoot>
            </table>
            <div
                className={
                    split
                        ? 'mx-auto grid grid-cols-3 gap-x-5 gap-y-1 text-ink @md:grid-cols-6'
                        : 'flex flex-wrap justify-center gap-x-5 gap-y-1 text-ink'
                }
            >
                {table.flat().map((count, i) => (
                    <Tex key={i}>{`${'abcdef'[i]} = ${count}`}</Tex>
                ))}
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 text-xs">
                <span className="flex items-center gap-1">
                    <span className="size-3 rounded-sm bg-series-1/30" /> Above expected
                </span>
                <span className="flex items-center gap-1">
                    <span className="size-3 rounded-sm bg-series-2/30" /> Below expected
                </span>
            </div>
            <div className="rounded-2xl bg-paper-2 p-3 text-center">
                {v === null ? (
                    <output className="text-sm">
                        Undefined · We need observations in at least two rows and two columns.
                    </output>
                ) : (
                    <output className="font-mono text-lg font-bold text-ink">
                        {phi !== null ? `φ = ${format(phi)}` : `V = ${format(v)}`}
                    </output>
                )}
            </div>
        </div>
    );
}

export function ExpectedA({ counts, reverse }: Pick<Props, 'counts' | 'reverse'>) {
    const { totals, columns, n, expected } = association(catTable(counts, false, reverse));
    if (!n) return null;
    const value = expected[0][0];
    const rounded = expectedCount(value);
    return (
        <Tex display className="overflow-x-auto text-base text-ink">
            {String.raw`E_a=\frac{${totals[0]}\times ${columns[0]}}{${n}}${Number(rounded) === value ? '=' : '\\approx '}${rounded}`}
        </Tex>
    );
}

export function PhiCalculation({ counts, reverse }: Pick<Props, 'counts' | 'reverse'>) {
    const table = catTable(counts, false, reverse);
    const { totals, columns, phi } = association(table);
    if (phi === null) return null;
    const [[a, b], [c, d]] = table;
    return (
        <Tex display className="overflow-x-auto text-base text-ink">
            {String.raw`\phi=\frac{${a}\cdot ${d}-${b}\cdot ${c}}{\sqrt{${totals[0]}\cdot ${totals[1]}\cdot ${columns[0]}\cdot ${columns[1]}}}\approx ${phi.toFixed(3)}`}
        </Tex>
    );
}

function ratio(numerator: number, denominator: number) {
    const { n, d } = fraction(numerator, denominator);
    return d === 1 ? String(n) : `${n}/${d}`;
}

function rounded(value: number) {
    const number = Number(value.toFixed(3));
    return { number, sign: Math.abs(value - number) < 1e-10 ? '=' : '\\approx' };
}

export function CellCalculations({ counts, reverse }: Pick<Props, 'counts' | 'reverse'>) {
    const observed = catTable(counts, true, reverse);
    const { totals, columns, n, chiSquare, v } = association(observed);
    if (v === null) return null;
    const sum = rounded(chiSquare);
    return (
        <div className="@container overflow-x-auto">
            <table aria-label="Cell calculations" className="w-full text-center text-xs text-ink @md:text-base">
                <thead>
                    <tr>
                        <th scope="col" className="text-left">
                            Cell
                        </th>
                        <th scope="col">
                            Expected <Tex>E</Tex>
                        </th>
                        <th scope="col" className="py-2">
                            <Tex>{String.raw`\dfrac{(O-E)^2}{E}`}</Tex>
                        </th>
                        <th scope="col" className="text-right">
                            Result
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {observed.map((row, i) =>
                        row.map((count, j) => {
                            const label = 'abcdef'[i * columns.length + j];
                            const product = totals[i] * columns[j];
                            const e = ratio(product, n);
                            // With E = product / n, keep each contribution exact until the final sum.
                            const contribution = product ? ratio((count * n - product) ** 2, n * product) : null;
                            return (
                                <tr key={label} className="border-t border-rule">
                                    <th scope="row" className="text-left">
                                        <Tex>{label}</Tex>
                                    </th>
                                    <td className="px-1 py-3">
                                        <Tex>{String.raw`\dfrac{${totals[i]}\times ${columns[j]}}{${n}}=${e}`}</Tex>
                                    </td>
                                    <td className="px-1">
                                        {contribution === null ? (
                                            '—'
                                        ) : (
                                            <Tex>{String.raw`\dfrac{(${count}-${e})^2}{${e}}`}</Tex>
                                        )}
                                    </td>
                                    <td className="text-right font-mono font-bold">{contribution ?? '—'}</td>
                                </tr>
                            );
                        }),
                    )}
                </tbody>
                <tfoot className="border-t-2 border-ink-3 bg-paper-2 font-bold">
                    <tr>
                        <th colSpan={3} scope="row" className="py-2 text-left">
                            Sum
                        </th>
                        <td className="text-right font-mono">
                            {sum.sign === '=' ? '' : '≈ '}
                            {sum.number}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}

export function CramersVCalculation({ counts, reverse }: Pick<Props, 'counts' | 'reverse'>) {
    const { n, totals, columns, chiSquare, v } = association(catTable(counts, true, reverse));
    if (v === null) return <output>V is undefined for these counts.</output>;
    const sum = rounded(chiSquare);
    const result = rounded(v);
    const r = totals.filter(Boolean).length;
    const c = columns.filter(Boolean).length;
    const scale = Math.min(r - 1, c - 1);
    return (
        <Tex display className="overflow-x-auto text-base text-ink">{String.raw`\begin{aligned}
            V &${sum.sign} \sqrt{\frac{${sum.number}}{${n}\times\min(${r}-1,${c}-1)}}\\[6pt]
              &= \sqrt{\frac{${sum.number}}{${n}\times\min(${r - 1},${c - 1})}}\\[6pt]
              &= \sqrt{\frac{${sum.number}}{${n}\times ${scale}}} ${result.sign} ${v.toFixed(3)}
        \end{aligned}`}</Tex>
    );
}

// Match the four sums and two means to their values in the equations.
const pearsonColors = {
    light: {
        product: '#7542a3',
        xx: '#185ca5',
        yy: '#aa4110',
        zProduct: '#00717b',
        covariance: '#ac2760',
        r: '#237029',
    },
    dark: {
        product: '#cfacff',
        xx: '#85bcff',
        yy: '#ffac78',
        zProduct: '#64dbe5',
        covariance: '#ff97c2',
        r: '#8ada89',
    },
};

const columns = [
    ['x', 'x'],
    ['y', 'y'],
    ['dx', 'd_x'],
    ['dy', 'd_y'],
    ['product', 'd_x d_y'],
    ['xx', 'd_x^2'],
    ['yy', 'd_y^2'],
    ['zx', 'z_x'],
    ['zy', 'z_y'],
    ['zProduct', 'z_x z_y'],
] as const;

type PearsonColumn = (typeof columns)[number][0];

function decimal(value: number) {
    return value.toFixed(3).replace(/^-0\.000$/, '0.000');
}

export function RankTable({ pairs, ranks, unit }: { pairs: Pair[]; ranks: Pair[]; unit: string }) {
    return (
        <div className="overflow-x-auto">
            <table
                className="mx-auto w-full max-w-md text-right font-mono text-xs text-ink sm:text-sm"
                aria-label="Spearman’s ranks"
            >
                <thead>
                    <tr>
                        <th scope="col" className="px-2 pb-2">
                            <Tex>x</Tex> ({unit})
                        </th>
                        <th scope="col" className="px-2 pb-2">
                            x-rank
                        </th>
                        <th scope="col" className="border-l border-rule px-2 pb-2">
                            <Tex>y</Tex> (h)
                        </th>
                        <th scope="col" className="px-2 pb-2">
                            y-rank
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {pairs.map(({ x, y }, i) => (
                        <tr key={i} className="border-t border-rule hover:bg-paper-2">
                            <td className="px-2 py-1.5">{decimal(x)}</td>
                            <td className="px-2 font-bold">{ranks[i].x}</td>
                            <td className="border-l border-rule px-2">{decimal(y)}</td>
                            <td className="px-2 font-bold">{ranks[i].y}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function PearsonCalculation({ pairs, unit }: { pairs: Pair[]; unit: string }) {
    const dark = useSyncExternalStore(subscribeToTheme, isDark, () => false);
    const colors = dark ? pearsonColors.dark : pearsonColors.light;
    const colored = (role: keyof typeof colors, value: number) =>
        String.raw`\textcolor{${colors[role]}}{${decimal(value)}}`;
    const { rows, covariance, sdx, sdy, r } = pearsonCalculation(pairs);
    const n = rows.length;
    const total = (key: PearsonColumn) =>
        rows.reduce<number | null>((total, row) => {
            const value = row[key];
            return total === null || value === null ? null : total + value;
        }, 0);
    const totals = columns.map(([key]) => total(key));
    const cells = (values: (number | null)[], highlights: Partial<Record<PearsonColumn, string>> = {}) =>
        columns.map(([key], i) => {
            const v = values[i];
            const color = v === null ? undefined : highlights[key];
            return (
                <td
                    key={key}
                    className={`whitespace-nowrap px-1 py-1.5 ${color ? 'font-bold' : ''}`}
                    style={color ? { color, backgroundColor: `${color}16` } : undefined}
                >
                    {v === null ? '—' : decimal(v).replace('-', '−')}
                </td>
            );
        });
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className="overflow-x-auto">
                <table className="w-full text-right font-mono text-xs text-ink" aria-label="Pearson’s r calculation">
                    <thead>
                        <tr className="text-sm">
                            <th scope="col" className="text-left">
                                #
                            </th>
                            {columns.map(([key, label]) => (
                                <th key={key} scope="col" className="whitespace-nowrap px-1 pb-2">
                                    <Tex>{label}</Tex>
                                    {key === 'x' || key === 'y' ? (
                                        <span className="block text-xs font-normal text-ink-2">
                                            {key === 'x' ? unit : 'h'}
                                        </span>
                                    ) : null}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, i) => (
                            <tr key={i} className="border-t border-rule hover:bg-paper-2">
                                <th scope="row" className="text-left text-ink-2">
                                    {i + 1}
                                </th>
                                {cells(columns.map(([key]) => row[key]))}
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-t-2 border-ink-3 bg-paper-2">
                        <tr>
                            <th scope="row" className="text-left">
                                Sum
                            </th>
                            {cells(totals, colors)}
                        </tr>
                        <tr>
                            <th scope="row" className="text-left">
                                Mean
                            </th>
                            {cells(
                                totals.map((t) => (t === null ? null : t / n)),
                                { product: colors.covariance, zProduct: colors.r },
                            )}
                        </tr>
                    </tfoot>
                </table>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-paper-2 p-3 text-center text-sm">
                <Tex
                    display
                    className="w-full overflow-x-auto"
                >{String.raw`\operatorname{Cov}(x,y)\approx\frac{${colored('product', total('product')!)}}{${n}}\approx ${colored('covariance', covariance)}`}</Tex>
                <div className="flex w-full flex-wrap justify-center gap-x-6 gap-y-2">
                    {(
                        [
                            ['x', sdx, 'xx'],
                            ['y', sdy, 'yy'],
                        ] as const
                    ).map(([label, sd, key]) => (
                        <Tex
                            key={label}
                            display
                            className="max-w-full overflow-x-auto"
                        >{String.raw`\operatorname{SD}(${label})\approx\sqrt{\frac{${colored(key, total(key)!)}}{${n}}}\approx ${decimal(sd)}`}</Tex>
                    ))}
                </div>
                {r === null ? (
                    <output>Undefined · A standard deviation is zero.</output>
                ) : (
                    <Tex
                        display
                        className="w-full overflow-x-auto"
                    >{String.raw`r\approx\frac{${colored('covariance', covariance)}}{${decimal(sdx)}\times ${decimal(sdy)}}\approx ${colored('r', r)}`}</Tex>
                )}
                {r !== null && (
                    <Tex
                        display
                        className="w-full overflow-x-auto"
                    >{String.raw`\frac{\sum z_x z_y}{${n}}\approx\frac{${colored('zProduct', total('zProduct')!)}}{${n}}\approx ${colored('r', r)}`}</Tex>
                )}
            </div>
        </div>
    );
}
