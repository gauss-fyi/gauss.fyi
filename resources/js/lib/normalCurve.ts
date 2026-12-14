export const MEAN = { min: -2, max: 2, step: 0.1 };
export const SD = { min: 0.5, max: 2, step: 0.1 };
export const X = { min: -6, max: 6, step: 0.05 };
export const Z = { min: -3, max: 3, step: 0.1 };

const limits = {
    step: { min: 0, max: 6, step: 1 },
    mean: MEAN,
    sd: SD,
    x: X,
    lower: X,
    upper: X,
    operation: { min: 0, max: 3, step: 1 },
    z: Z,
    divisor: { min: 0, max: 2, step: 1 },
    width: SD,
    omit: { min: 0, max: 3, step: 1 },
    candidate: X,
    trial: { min: -1, max: 3, step: 0.05 },
};

export type NormalState = Record<keyof typeof limits, number>;

export const defaults: NormalState = {
    step: 0,
    mean: 0,
    sd: 1,
    x: 1,
    lower: -1,
    upper: 1,
    operation: 0,
    z: 1,
    divisor: 0,
    width: 1,
    omit: 0,
    candidate: 0,
    trial: 0,
};

export function snap(value: number, { min, max, step }: typeof X) {
    const bounded = Math.max(min, Math.min(max, value));
    return Number((Math.round(bounded / step) * step).toFixed(2));
}

export function normalState(saved: unknown): NormalState {
    const state = { ...defaults };
    if (saved && typeof saved === 'object') {
        for (const key of Object.keys(limits) as (keyof NormalState)[]) {
            const value = (saved as Record<string, unknown>)[key];
            if (typeof value === 'number' && Number.isFinite(value)) state[key] = snap(value, limits[key]);
        }
    }
    if (state.lower > state.upper) [state.lower, state.upper] = [state.upper, state.lower];
    return state;
}

export function shapeAt(z: number, operation: number) {
    const square = z * z;
    return [square, -square, -square / 2, Math.exp(-square / 2)][operation];
}

// The unscaled exponential has area σ√(2π). Dividing the heights scales the entire area.
export function areaFactor(sd: number, divisor: number) {
    return [sd * Math.sqrt(2 * Math.PI), sd, 1][divisor];
}

export function decimal(value: number) {
    return value !== 0 && Math.abs(value) < 0.0001 ? value.toExponential(3) : value.toFixed(4);
}
