import { expect, test } from 'vite-plus/test';
import { defaultState, example, parseState, RunningMoments, serializeState } from '../resources/js/lib/examples';

test('a shared variant comparison can start with a single person', () => {
    const state = { ...defaultState('genetics'), step: 5, n: 1 };
    expect(example('genetics').n.presets).toContain(1);
    expect(parseState(serializeState(state))).toEqual(state);
    expect(parseState({ ...state, n: 0 }).n).toBe(1);
});

test('small groups show the statistics available as people are added or removed', () => {
    const heights = new Float64Array([160, 170, 180]);
    const moments = new RunningMoments();
    expect(moments.of(heights, 0)).toBeUndefined();
    expect(moments.of(heights, 1)).toEqual({ mean: 160 });
    expect(moments.of(heights, 2)).toEqual({ mean: 165, sd: Math.sqrt(50) });
    expect(moments.of(heights, 3)?.skewness).toBeCloseTo(0);
    expect(moments.of(heights, 1)).toEqual({ mean: 160 });
});
