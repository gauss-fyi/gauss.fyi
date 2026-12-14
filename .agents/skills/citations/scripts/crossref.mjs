// The checker processes references sequentially. Leave room between requests
// even when the runner is close enough to get a response in milliseconds.
let nextRequest = 0;

function retryDelay(header, attempt) {
    if (header && /^\d+$/.test(header)) return Number(header) * 1000;
    const date = Date.parse(header ?? '');
    return Number.isFinite(date) ? date - Date.now() : 2000 * 2 ** attempt;
}

export async function fetchCrossref(request) {
    for (let attempt = 0; ; attempt++) {
        const pause = nextRequest - Date.now();
        if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
        nextRequest = Date.now() + 1000;
        const response = await request();
        if (response.status !== 429 || attempt === 2) return response;

        const delay = retryDelay(response.headers.get('Retry-After'), attempt);
        if (delay > 60_000) throw new Error('Crossref rate limit (HTTP 429) requests a wait over one minute');
        nextRequest = Math.max(nextRequest, Date.now() + delay);
        console.warn(`Crossref rate limit (HTTP 429). Retrying in ${Math.ceil((nextRequest - Date.now()) / 1000)}s.`);
        await response.body?.cancel();
    }
}
