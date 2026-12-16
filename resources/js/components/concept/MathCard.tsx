import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import type { ReactNode } from 'react';
import { Tex } from '@/components/math/Tex';
import type { Example, Moments, SampleMoments } from '@/lib/examples';

interface Props {
    children: ReactNode;
    example: Example;
    k: number;
    theory: Moments | undefined;
    sample: SampleMoments | undefined;
    format: (value: number) => string;
}

// The formula, its rules in words, and theory against the draws shown.
export function MathCard({ example, k, theory, sample, format, children }: Props) {
    const rows: [string, keyof Moments][] = [
        ['Mean', 'mean'],
        ['Standard deviation', 'sd'],
        ['Skewness', 'skewness'],
    ];
    const display = (key: keyof Moments, value: number) => (key === 'skewness' ? value.toFixed(2) : format(value));

    const unit = measurement(useUnits(), example.unit);
    return (
        <div className="flex flex-col gap-2 rounded-2xl bg-paper-2 px-4 py-3 text-[15px] text-ink-2">
            <Tex className="text-[17px] leading-relaxed text-ink">
                {example.formula(k, +unit.number(example.center))}
            </Tex>
            {children}
            {theory && (
                <table className="mt-1 w-full font-mono text-xs tabular-nums">
                    <caption className="sr-only">Theory compared with the {example.item.many} shown</caption>
                    <thead>
                        <tr className="text-left text-ink-3">
                            <th scope="col" className="py-0.5 font-normal" />
                            <th scope="col" className="py-0.5 text-right font-normal">
                                theory
                            </th>
                            <th scope="col" className="py-0.5 text-right font-normal">
                                shown
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(([label, key]) => (
                            <tr key={key} className="border-t border-rule">
                                <th scope="row" className="py-0.5 text-left font-normal">
                                    {label}
                                </th>
                                <td className="py-0.5 text-right text-ink">{display(key, theory[key])}</td>
                                <td className="py-0.5 text-right text-ink">
                                    {sample?.[key] === undefined ? '–' : display(key, sample[key])}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
