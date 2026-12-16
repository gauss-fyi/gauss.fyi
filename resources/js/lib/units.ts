import type { Critter } from './spread';

export type UnitSystem = 'us' | 'metric';

// Always store simulations in their source units. Round only when formatting a label.
const conversions: Record<string, { symbol: string; factor: number; precision: number }> = {
    km: { symbol: 'mi', factor: 1 / 1.609344, precision: 2 },
    cm: { symbol: 'in', factor: 1 / 2.54, precision: 2 },
    mm: { symbol: 'in', factor: 1 / 25.4, precision: 3 },
    'cm/min': { symbol: 'in/min', factor: 1 / 2.54, precision: 2 },
    kg: { symbol: 'lb', factor: 1 / 0.45359237, precision: 2 },
};

export function measurement(system: UnitSystem, unit: string) {
    const squared = unit.endsWith('²');
    const base = squared ? unit.slice(0, -1) : unit;
    const target = system === 'us' ? conversions[base] : undefined;
    const symbol = target ? target.symbol + (squared ? '²' : '') : unit;
    const factor = (target?.factor ?? 1) ** (squared ? 2 : 1);
    const value = (x: number) => x * factor;
    const source = (x: number) => x / factor;
    const number = (x: number, digits = 2) => String(+value(x).toFixed(Math.max(digits, target?.precision ?? 0)));
    const format = (x: number, digits = 2) => number(x, digits) + ' ' + symbol;
    return { symbol, factor, value, source, number, format };
}

// Standalone labels in sentences, such as "height in inches".
export function unitName(symbol: string) {
    switch (symbol) {
        case 'in':
            return 'inches';
        case 'in/min':
            return 'inches per minute';
        case 'mi':
            return 'miles';
        case 'lb':
            return 'pounds';
        default:
            return symbol;
    }
}

export function displayAxis(system: UnitSystem, axis: Critter): Critter {
    const { symbol, factor, value } = measurement(system, axis.unit);
    if (factor === 1) return axis;
    return {
        ...axis,
        unit: symbol,
        domain: [value(axis.domain[0]), value(axis.domain[1])],
        step: value(axis.step),
        digits: 2,
    };
}

export function temperature(system: UnitSystem) {
    const metric = system === 'metric';
    const factor = metric ? 5 / 9 : 1;
    const offset = metric ? 32 : 0;
    const value = (f: number) => (f - offset) * factor;
    const source = (x: number) => x / factor + offset;
    const symbol = metric ? '°C' : '°F';
    const format = (f: number) => +value(f).toFixed(1) + ' ' + symbol;
    const difference = (f: number) => +(f * factor).toFixed(1);
    return { factor, offset, value, source, symbol, format, difference };
}

const words: Record<string, string> = {
    kilometer: 'mile',
    centimeter: 'inch',
    millimeter: 'inch',
    kilogram: 'pound',
};
const symbols: Record<string, string> = { kilometer: 'km', centimeter: 'cm', millimeter: 'mm', kilogram: 'kg' };

// Applied to Markdown text nodes only. Links, source text, math, and the editor keep their original values.
export function unitText(text: string, system: UnitSystem) {
    if (system === 'metric') {
        return text
            .replace(/([-+]?\d+(?:\.\d+)?)\s*°F\b/g, (_, raw) => temperature(system).format(+raw))
            .replace(/°F/g, '°C');
    }
    return text.replace(
        /(?:\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s+)?\b((?:km|cm\/min|cm|mm|kg)\b²?|kilometer|centimeter|millimeter|kilogram)(s?)(?!\w| of mercury)/g,
        (original, raw: string | undefined, unit: string, plural: string, index: number) => {
            const display = measurement(system, symbols[unit] ?? unit);
            const followedByIn = /^ in\b/.test(text.slice(index + original.length));
            const word = words[unit] ?? (display.symbol === 'in' && followedByIn ? 'inch' : undefined);
            if (!word && plural) return original;
            const amount = raw === undefined ? undefined : display.number(Number(raw.replaceAll(',', '')));
            const many = amount === undefined ? !!plural : amount !== '1';
            const label = word ? word + (many ? (word === 'inch' ? 'es' : 's') : '') : display.symbol;
            return amount === undefined ? label : amount + ' ' + label;
        },
    );
}

// A live numeric slot can carry a unit in the surrounding editable sentence.
export function unitSlot(value: string | number, suffix: string, system: UnitSystem) {
    const unit = /^\s+((?:cm\/min|cm|mm|kg|km|°F)\b²?)(?! of mercury)/.exec(suffix)?.[1];
    if (!unit || !Number.isFinite(+value)) return value;
    if (unit === '°F') return system === 'metric' ? +temperature(system).value(+value).toFixed(1) : value;
    if (system === 'metric') return typeof value === 'number' ? +value.toFixed(2) : value;
    return measurement(system, unit).number(+value);
}
