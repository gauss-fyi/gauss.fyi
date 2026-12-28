import { expect, test } from 'vite-plus/test';
import { advance, limit, start, targets } from '../resources/js/lib/largeNumbers';

for (const kind of ['coin', 'die', 'height', 'income'] as const) {
    test(kind + ' continues the same draw sequence when paused or stepped', () => {
        const initial = start(628);
        const first = advance(kind, initial, 7);
        const next = advance(kind, first, 8);
        expect(next.recent.slice(0, 7)).toEqual(first.recent);
        expect(advance(kind, next, 1000)).toEqual(advance(kind, initial, 1000));
        expect(initial.recent).toEqual([]);
        expect(initial.points).toEqual([]);
        expect(initial.faces.every((n) => n === 0)).toBe(true);
    });
}
test('the coin counts heads and the die counts all twenty outcomes', () => {
    const coin = advance('coin', start(10), 8);
    expect(coin.sum).toBe(coin.recent.reduce((a, b) => a + b, 0));
    expect(coin.points.at(-1)).toEqual([8, coin.sum / 8]);
    const rolls = advance('die', start(124), limit);
    expect(rolls.faces).toHaveLength(20);
    expect(rolls.faces.reduce((a, b) => a + b, 0)).toBe(limit);
    for (const face of rolls.faces) expect(Math.abs(face / limit - 0.05)).toBeLessThan(0.001);
});
test('a million observations converge to the stated targets with bounded chart data', () => {
    for (const kind of ['coin', 'height', 'income'] as const) {
        const sample = advance(kind, start(482), limit);
        expect(Math.abs(sample.sum / limit / targets[kind] - 1)).toBeLessThan(0.005);
        expect(sample.points.length).toBeLessThan(600);
        expect(sample.recent).toHaveLength(8);
    }
});
