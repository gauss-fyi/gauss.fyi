export const MEAN = { min: -3, max: 3, step: 0.1 };
export const SD = { min: 0.1, max: 2, step: 0.1 };
export const X = { min: -6, max: 6, step: 0.05 };
export const AXIS = { min: -12, max: 12, step: 0.1 };
const point = { ...AXIS, step: X.step };
export const Z = { min: -6, max: 6, step: 0.1 };
export const BELL_Z = { min: -4, max: 4, step: 0.1 };

const limits = {
    step: { min: 0, max: 6, step: 1 },
    mean: MEAN,
    sd: SD,
    xMin: AXIS,
    xMax: AXIS,
    x: point,
    lower: point,
    upper: point,
    z: Z,
    bellZ: BELL_Z,
    divisor: { min: 0, max: 2, step: 1 },
    width: SD,
    formulaSd: SD,
    omit: { min: 0, max: 3, step: 1 },
    candidate: point,
    trial: { min: -1, max: 3, step: 0.05 },
};

export type NormalState = Record<keyof typeof limits, number>;

export const defaults: NormalState = {
    step: 0,
    mean: 0,
    sd: 1,
    ...fittedLimits(0, 1, true),
    x: 1,
    lower: -1,
    upper: 1,
    z: 1,
    bellZ: 1,
    divisor: 0,
    width: 1,
    formulaSd: 1.5,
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
    // Keep the peak reachable when the reader moves the mean past a zoomed-in axis.
    state.xMin = Math.min(state.xMin, snap(state.mean - AXIS.step, AXIS));
    state.xMax = Math.max(state.xMax, snap(state.mean + AXIS.step, AXIS));
    const { min, max } = xRange(state);
    if (state.x < min || state.x > max) state.x = state.mean;
    if (state.candidate < min || state.candidate > max) state.candidate = state.mean;
    if (state.lower > state.upper) [state.lower, state.upper] = [state.upper, state.lower];
    if (state.upper < min || state.lower > max) {
        state.lower = snap(state.mean - state.sd, point);
        state.upper = snap(state.mean + state.sd, point);
    }
    state.lower = Math.max(min, state.lower);
    state.upper = Math.min(max, state.upper);
    return state;
}

export function xRange({ xMin, xMax }: NormalState) {
    return { min: xMin, max: xMax, step: X.step };
}

function fittedLimits(mean: number, sd: number, showStandard: boolean) {
    const left = mean - 4 * sd;
    const right = mean + 4 * sd;
    return {
        xMin: snap(showStandard ? Math.min(left, -4) : left, AXIS),
        xMax: snap(showStandard ? Math.max(right, 4) : right, AXIS),
    };
}

export function updateNormalState(current: NormalState, change: Partial<NormalState>) {
    const next = { ...current, ...change };
    // Only the first graph overlays the standard normal. Keep custom limits during point and interval edits.
    if (next.step <= 2 && (next.step !== current.step || next.mean !== current.mean || next.sd !== current.sd)) {
        Object.assign(next, fittedLimits(next.mean, next.sd, next.step === 0));
    }
    return normalState(next);
}

// Scale the density axis with the peak. Its fraction of the plot height is
// 1 / (1 + σ), so the peak stays on screen and still rises as σ decreases.
export function sdFromPeak(fraction: number) {
    return fraction <= 0 ? SD.max : snap(1 / fraction - 1, SD);
}

export function normalExponent(z: number) {
    return -(z * z) / 2;
}

export function bellHeight(z: number) {
    return Math.exp(normalExponent(z));
}

export function logLikelihood(densities: Float64Array) {
    return densities.reduce((sum, density) => sum + Math.log(density), 0);
}

// The unscaled exponential has area σ√(2π). Dividing the heights scales the entire area.
export function areaFactor(sd: number, divisor: number) {
    return [sd * Math.sqrt(2 * Math.PI), sd, 1][divisor];
}

export function formulaCurve({ omit, formulaSd }: NormalState) {
    const mean = omit === 1 ? 0 : 1;
    const sd = omit === 2 ? 1 : formulaSd;
    // Omitting σ in the exponent leaves the selected σ in the leading factor.
    const factor = omit === 3 ? areaFactor(sd, 0) : sd / formulaSd;
    return { mean, sd, factor };
}

export function decimal(value: number) {
    return value !== 0 && Math.abs(value) < 0.0001 ? value.toExponential(3) : value.toFixed(4);
}
