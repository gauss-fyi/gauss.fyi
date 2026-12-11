import { expect, test } from 'vite-plus/test';

import { defaultFreedomState, parseFreedomState, serializeFreedomState } from '../resources/js/lib/freedom';

test('existing links still open the concept, regression, and sample SD steps', () => {
    const steps = [0, 1, 2].map((step) => parseFreedomState({ version: 1, step }).step);
    expect(steps).toEqual([0, 4, 2]);
});

test('sharing the variance experiment restores the same samples and sample size', () => {
    const state = { ...defaultFreedomState(), step: 3, seed: 42, sampleSize: 25, sampleCount: 501 };
    expect(parseFreedomState(serializeFreedomState(state))).toEqual(state);
});

test('a saved sample mean stays on step two after the walkthrough is reordered', () => {
    const state = { ...defaultFreedomState(), step: 1, sampleLocked: 2, sampleMeanFixed: false };
    expect(parseFreedomState(serializeFreedomState(state))).toEqual(state);
});
