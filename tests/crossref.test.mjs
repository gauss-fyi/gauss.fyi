import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

test('Crossref lookups are spaced apart and honor Retry-After', async () => {
    const { fetchCrossref } = await import('../.agents/skills/citations/scripts/crossref.mjs');
    const request = vi
        .fn()
        .mockResolvedValueOnce(new Response())
        .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '5' } }))
        .mockResolvedValueOnce(new Response());
    await fetchCrossref(request);
    const second = fetchCrossref(request);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5999);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect((await second).status).toBe(200);
});

test.each([
    [429, 3],
    [404, 1],
])('HTTP %i still fails after %i attempts', async (status, attempts) => {
    const { fetchCrossref } = await import('../.agents/skills/citations/scripts/crossref.mjs');
    const request = vi.fn(async () => new Response(null, { status }));
    const result = fetchCrossref(request);
    await vi.runAllTimersAsync();
    expect((await result).status).toBe(status);
    expect(request).toHaveBeenCalledTimes(attempts);
});
