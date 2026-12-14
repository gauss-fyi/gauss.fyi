import { expect, test } from 'vite-plus/test';

import {
    defaultFreedomState,
    parseFreedomState,
    serializeFreedomState,
    varianceExamples,
} from '../resources/js/lib/freedom';

test('existing links still open the concept, regression, and sample SD steps', () => {
    const steps = [0, 1, 2].map((step) => parseFreedomState({ version: 1, step }).step);
    expect(steps).toEqual([0, 4, 2]);
});

test('sharing the variance experiment restores the same samples and sample size', () => {
    const state = {
        ...defaultFreedomState(),
        step: 3,
        seed: 42,
        populationMean: 12,
        errorSize: 1.5,
        sampleSize: 25,
        sampleCount: 1_000_000,
        correctedSampleCount: 37,
    };
    expect(parseFreedomState(serializeFreedomState(state))).toEqual(state);
    expect(parseFreedomState({ ...state, sampleCount: 1_000_001 }).sampleCount).toBe(1_000_000);
});

test('a saved sample mean stays on step two after the walkthrough is reordered', () => {
    const state = { ...defaultFreedomState(), step: 1, sampleLocked: 2, sampleMeanFixed: false };
    expect(parseFreedomState(serializeFreedomState(state))).toEqual(state);
    expect(parseFreedomState({ ...state, sampleCount: 1_000_001 }).sampleCount).toBe(1_000_000);
});

test('the five examples move the sample mean without changing the spread', () => {
    const samples = varianceExamples(5, 1);
    expect(samples.map((sample) => sample.sampleMean)).toEqual([2, 4, 5, 6, 8]);
    expect(samples.map((sample) => sample.populationSS)).toEqual([47.5, 7.5, 2.5, 7.5, 47.5]);
    expect(samples.map((sample) => sample.sampleSS)).toEqual([2.5, 2.5, 2.5, 2.5, 2.5]);
    expect(samples.map((sample) => sample.reduction)).toEqual([45, 5, 0, 5, 45]);
});

test('the reduction is five times the squared sampling error, including at zero error', () => {
    for (const mean of [3, 5, 15]) {
        for (const size of [0, 0.5, 1, 1.5, 2]) {
            for (const sample of varianceExamples(mean, size)) {
                const sum = sample.observations.reduce((a, b) => a + b, 0);
                expect(sum / 5).toBe(sample.sampleMean);
                expect(sample.populationSS - sample.sampleSS).toBe(5 * sample.error ** 2);
            }
        }
    }
});

test('older shared simulations preserve their settings and restore the new controls safely', () => {
    expect(parseFreedomState({ version: 2, step: 3, sampleSize: 3, sampleCount: 10 })).toMatchObject({
        step: 3,
        sampleSize: 3,
        sampleCount: 10,
        correctedSampleCount: 10,
        populationMean: 5,
        errorSize: 1,
    });
    expect(parseFreedomState({ populationMean: -20, errorSize: 12 })).toMatchObject({
        populationMean: 3,
        errorSize: 2,
    });
});
