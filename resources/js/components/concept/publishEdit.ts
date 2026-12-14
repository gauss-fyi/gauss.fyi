export async function publishEdit(url: string, payload: unknown) {
    const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];
    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
        },
        body: JSON.stringify(payload),
    });
    if (response.redirected || response.status === 419 || response.status === 401)
        throw new Error('Sign in again in another tab, then retry.');
    if (response.status === 409)
        throw new Error('This text has changed or has a pending draft. Check the page editor before publishing.');
    if (response.status === 422) throw new Error('Check the length of the text and keep all live values in place.');
    if (!response.ok || !(await response.json()).published) throw new Error('Could not publish. Please try again.');
}
