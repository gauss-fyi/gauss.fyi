export type DiscreteModel =
    | { kind: 'binomial'; n: number; p: number }
    | { kind: 'geometric'; p: number }
    | { kind: 'poisson'; lambda: number };

export interface Mass {
    k: number;
    probability: number;
    cumulative: number;
}

// The geometric variable counts trials, including the first success.
export function moments(model: DiscreteModel) {
    switch (model.kind) {
        case 'binomial':
            return { mean: model.n * model.p, variance: model.n * model.p * (1 - model.p) };
        case 'geometric':
            return { mean: 1 / model.p, variance: (1 - model.p) / model.p ** 2 };
        case 'poisson':
            return { mean: model.lambda, variance: model.lambda };
    }
}

// Use the ratio of consecutive masses within the lesson’s slider ranges. For
// unbounded counts leave the remaining tail intact, without rescaling the bars.
export function massGrid(model: DiscreteModel): Mass[] {
    const grid: Mass[] = [];
    let k = model.kind === 'geometric' ? 1 : 0;
    let probability =
        model.kind === 'geometric'
            ? model.p
            : model.kind === 'poisson'
              ? Math.exp(-model.lambda)
              : (1 - model.p) ** model.n;
    let cumulative = 0;
    for (;;) {
        cumulative += probability;
        const last = model.kind === 'binomial' && k === model.n;
        grid.push({ k, probability, cumulative: last ? 1 : Math.min(1, cumulative) });
        if (last || (model.kind !== 'binomial' && k >= 5 && cumulative >= 0.995)) return grid;

        switch (model.kind) {
            case 'binomial':
                probability *= ((model.n - k) * model.p) / ((k + 1) * (1 - model.p));
                break;
            case 'geometric':
                probability *= 1 - model.p;
                break;
            case 'poisson':
                probability *= model.lambda / (k + 1);
                break;
        }
        k++;
    }
}

// Simulate the experiment itself, including outcomes beyond the plotted range.
export function drawCount(model: DiscreteModel, random: () => number): number {
    let count = 0;
    switch (model.kind) {
        case 'binomial':
            for (let i = 0; i < model.n; i++) if (random() < model.p) count++;
            return count;
        case 'geometric':
            while (random() >= model.p) count++;
            return count + 1;
        case 'poisson': {
            // Count the exponential waiting times that fit into one hour.
            let elapsed = 0;
            while ((elapsed -= Math.log1p(-random()) / model.lambda) <= 1) count++;
            return count;
        }
    }
}
