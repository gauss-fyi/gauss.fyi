import { seeded } from './spread';

export type Experiment = 'coin' | 'die' | 'height' | 'income';
export const targets = { coin: 0.5, die: 1 / 20, height: 170, income: 60_000 };
export const limit = 1_000_000;

export function start(seed: number) {
    return {
        seed,
        count: 0,
        sum: 0,
        faces: Array<number>(20).fill(0),
        recent: [] as number[],
        points: [] as [number, number][],
    };
}

export type Run = ReturnType<typeof start>;

export function advance(kind: Experiment, run: Run, count: number): Run {
    const means = kind === 'height' || kind === 'income';
    const random = seeded(run.seed, run.count * (means ? 2 : 1));
    const faces = run.faces.slice();
    const points = run.points.slice();
    const recent = run.recent.slice();
    let sum = run.sum;
    for (let n = run.count + 1; n <= count; n++) {
        let value: number;
        if (kind === 'coin') {
            value = Number(random() < targets.coin);
        } else if (kind === 'die') {
            value = Math.floor(random() * 20) + 1;
            faces[value - 1]++;
        } else {
            const z = Math.sqrt(-2 * Math.log1p(-random())) * Math.cos(2 * Math.PI * random());
            // E[exp(Z)] = exp(1/2), so the lognormal mean is exactly the target.
            value = kind === 'height' ? targets.height + 10 * z : targets.income * Math.exp(z - 0.5);
        }
        if (n > count - 8) recent.push(value);
        sum += value;
        // Retain every early point, then sample the trace evenly on a log axis.
        if (kind !== 'die' && n >= (points.at(-1)?.[0] ?? 0) * 1.02) points.push([n, sum / n]);
    }
    return { seed: run.seed, count, sum, faces, recent: recent.slice(-8), points };
}
