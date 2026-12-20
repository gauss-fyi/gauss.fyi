import { Tex } from './Tex';

interface Props {
    // One TeX line per step, each with `&=` where the lines should align.
    lines: string[];
    // Smaller type and padding, for a narrow column beside a chart.
    compact?: boolean;
    className?: string;
}

// Keep the calculations at full precision. If a displayed operand or result
// was rounded, the numbers readers see may no longer give an exact equality.
export function relation(places: number, ...numbers: number[]) {
    return numbers.some((n) => Math.abs(n - Number(n.toFixed(places))) > 1e-10) ? '\\approx' : '=';
}

// A calculation worked one step per line, with the equals signs lined up.
// Wide lines scroll sideways inside the card instead of widening the page.
export function Derivation({ lines, compact = false, className = '' }: Props) {
    return (
        <div
            className={`overflow-x-auto rounded-2xl bg-paper-2 text-ink ${compact ? 'px-4 py-3 text-[14px]' : 'px-5 py-4 text-[14px] sm:text-[16px]'} ${className}`}
        >
            <Tex display>
                {String.raw`\begin{aligned}` + lines.join(String.raw`\\[8pt]`) + String.raw`\end{aligned}`}
            </Tex>
        </div>
    );
}
