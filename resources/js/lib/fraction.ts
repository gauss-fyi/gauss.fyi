// A fraction in lowest terms.
export interface Fraction {
    n: number;
    d: number;
}

export function fraction(n: number, d: number): Fraction {
    const divisor = gcd(n, d) || 1;

    return { n: n / divisor, d: d / divisor };
}

function gcd(a: number, b: number): number {
    return b === 0 ? Math.abs(a) : gcd(b, a % b);
}
