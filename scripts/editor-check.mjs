// Run with the local development server and built assets. All edits stay in the browser.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

async function checkTyping(field) {
    const original = await field.inputValue();
    await field.selectText();
    await field.pressSequentially('one two three');
    await field.press('Meta+z');
    assert.equal(await field.inputValue(), 'one two ');
    await field.press('Control+z');
    assert.equal(await field.inputValue(), 'one ');
    await field.press('Control+Shift+z');
    assert.equal(await field.inputValue(), 'one two ');
    await field.press('Meta+Shift+z');
    assert.equal(await field.inputValue(), 'one two three');
    await field.press('Control+z');
    await field.pressSequentially('new');
    await field.press('Control+y');
    assert.equal(await field.inputValue(), 'one two new');
    for (let i = 0; i < 3; i++) await field.press('Control+z');
    assert.equal(await field.inputValue(), original);
    assert.deepEqual(await field.evaluate((el) => [el.selectionStart, el.selectionEnd]), [0, original.length]);
}

async function checkEmphasis(field) {
    const original = await field.inputValue();
    await field.selectText();
    await field.pressSequentially('a few words');
    await field.evaluate((el) => el.setSelectionRange(2, 6, 'backward'));
    const selected = () => field.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd));
    await field.press('*');
    assert.equal(await field.inputValue(), 'a *few* words');
    assert.equal(await selected(), 'few');
    await field.press('*');
    assert.equal(await field.inputValue(), 'a **few** words');
    assert.equal(await selected(), 'few');
    await field.press('Meta+z');
    assert.equal(await field.inputValue(), 'a *few* words');
    await field.press('Control+z');
    assert.equal(await selected(), 'few ');
    await field.press('Control+y');
    assert.equal(await selected(), 'few');
    await field.press('Control+z');
    await field.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length));
    await field.press('*');
    assert.equal(await field.inputValue(), 'a few words*');
    for (let i = 0; i < 4; i++) await field.press('Control+z');
    assert.equal(await field.inputValue(), original);
}

async function checkEditor(page) {
    const button = (name) => page.getByRole('button', { name, exact: true });
    await page.goto('/concepts/normal-distribution');
    await page.locator('button[title="Edit text"]').first().click();
    const inline = page.getByRole('dialog').locator('textarea');
    await checkTyping(inline);
    await inline.press('*');
    assert.equal(await inline.inputValue(), '*');
    await inline.press('Meta+z');
    assert.ok(await button('Save and publish').isDisabled());
    await button('Cancel').click();

    await page.locator('button[aria-label^="Edit text —"]').first().click();
    await checkEmphasis(inline);
    assert.ok(await button('Save and publish').isDisabled());
    await button('Cancel').click();

    await page.locator('button[title="Edit step"]').first().click();
    const body = page.getByLabel('Markdown body').first();
    await checkTyping(body);
    await checkEmphasis(body);
    assert.ok(await button('Save and publish').isDisabled());
    await body.pressSequentially('alpha beta');
    await body.press('Meta+z');
    await page
        .locator('dialog p')
        .filter({ hasText: /^alpha$/ })
        .waitFor();
    const title = page.getByLabel('Step heading').first();
    await checkTyping(title);
    assert.equal(await body.inputValue(), 'alpha ');
    await body.pressSequentially('beta');
    for (let i = 0; i < 7; i++) await body.press('Backspace');
    await body.press('Meta+z');
    assert.equal(await body.inputValue(), 'alpha ');
    await body.press('Meta+z');
    assert.equal(await body.inputValue(), 'alpha beta');
    await body.evaluate((el) => el.setSelectionRange(0, 0));
    for (let i = 0; i < 8; i++) await body.press('Delete');
    await body.press('Meta+z');
    assert.equal(await body.inputValue(), 'beta');
    await body.press('Meta+z');
    assert.equal(await body.inputValue(), 'alpha beta');
    // Exercise a paste without touching the system clipboard.
    await body.evaluate((el) => {
        const options = { bubbles: true, inputType: 'insertFromPaste' };
        el.dispatchEvent(new InputEvent('beforeinput', options));
        el.setRangeText('several pasted words ', 0, 0, 'end');
        el.dispatchEvent(new InputEvent('input', options));
    });
    assert.equal(await body.inputValue(), 'several pasted words alpha beta');
    await body.press('Control+z');
    assert.equal(await body.inputValue(), 'alpha beta');
    await button('Cancel').click();

    await page.goto('/admin/concepts/normal-distribution/bell-curve');
    await checkTyping(body);
    await checkEmphasis(body);
    await body.pressSequentially('insert here');
    await body.evaluate((el) => el.setSelectionRange(7, 11));
    await button('{{curve}}').click();
    assert.equal(await body.inputValue(), 'insert {{curve}}');
    await body.press('Control+z');
    assert.equal(await body.inputValue(), 'insert here');
    await body.press('Control+y');
    assert.equal(await body.inputValue(), 'insert {{curve}}');
}

async function checkLessonLocations(page) {
    const captions = ['inline-cat-zero-ranges', 'inline-cat-zero-spread', 'inline-cat-estimated-proportions'];
    await page.goto('/admin/concepts/sampling-distribution/sample-means#' + captions[0]);
    const filter = page.getByLabel('Filter by lesson page');
    const find = page.getByRole('searchbox', { name: 'Find text' });
    const select = page.getByRole('button', { name: 'Select passage', exact: true });
    const target = page.locator('#' + captions[0] + ' textarea');
    await target.waitFor();
    assert.ok(await target.evaluate((el) => el.getBoundingClientRect().top < innerHeight));
    const passage = await Promise.all(captions.map((id) => page.locator('#' + id + ' textarea').inputValue()));
    await find.fill(passage.join(' '));
    assert.equal(await select.count(), 3);
    await find.fill('');
    const selection = () =>
        page.evaluate(() => {
            const field = document.activeElement;
            return field.value.slice(field.selectionStart, field.selectionEnd);
        });
    await filter.selectOption('step-3');
    await page.getByText('Page 4', { exact: true }).waitFor();
    await find.fill('Drag across the graph');
    await page.getByRole('heading', { name: 'Population graph', exact: true }).waitFor();
    assert.equal(await select.count(), 1);
    await filter.selectOption('step-2');
    await find.fill('The population mean is 2 mi and the population SD is 1.0027 mi');
    await page.getByRole('heading', { name: 'Draw history', exact: true }).waitFor();
    await select.click();
    assert.equal(await selection(), 'The population mean is {{value1}} and the population SD is {{value2}}');
    await find.fill('');
    await filter.selectOption('step-quantifying-uncertainty');
    await find.fill('For example, how often does a sample mean fall');
    await select.click();
    assert.equal(await selection(), 'For example, **how often does a sample mean fall');
    await page.getByText('Page 7', { exact: true }).waitFor();
    await page.setViewportSize({ width: 375, height: 812 });
    await find.fill('');
    await filter.selectOption('applets');
    assert.equal(await page.getByRole('heading', { name: 'Draw history', exact: true }).count(), 2);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1280, height: 720 });
}

async function checkProductionCopy(page) {
    const copy = (body) => ({
        title: 'Intervals',
        summary: 'Summary',
        page: { blocks: { 'step-1': { label: 'Sampling', title: 'Example', body } } },
    });
    await page.route('**/production-copy*', async (route) => {
        assert.equal(route.request().method(), 'GET');
        await route.fulfill({
            json: {
                url: 'https://gauss.fyi/concepts/confidence-intervals',
                local: copy('The population. We estimate the population mean.'),
                production: copy('The population mean.'),
            },
        });
    });
    await page.goto('/concepts/confidence-intervals');
    await page.getByRole('button', { name: 'Production differs · 1', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare with production' });
    await dialog.getByText('Production', { exact: true }).waitFor();
    assert.ok((await dialog.innerText()).includes('We estimate the population mean.'));
    await dialog.getByRole('button', { name: 'Close comparison' }).click();
    await dialog.waitFor({ state: 'hidden' });
}

async function checkPangram(page) {
    let submissions = 0;
    let installed = false;
    let checks = 0;
    const fingerprint = 'a'.repeat(64);
    const text = 'All saved paragraphs.\n\nAnother paragraph.';
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                writeText: async (value) => {
                    window.copiedText = value;
                },
            },
        });
    });
    // Read the real extraction before switching to the mock for score submissions.
    await page.goto('/concepts/normal-distributions-in-nature/genetics');
    await page.getByRole('button', { name: /^(Check with Pangram|Pangram ·)/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Check with Pangram' });
    const genetics = await dialog.getByLabel('Saved lesson text').inputValue();
    assert.match(genetics, /12,000 variants/);
    assert.match(genetics, /mean is 163 cm/);
    assert.match(genetics, /standard deviation of 7 cm/);
    assert.match(genetics, /adds or subtracts 0\.40 mm/);
    assert.match(genetics, /standard deviation of 3\.1 cm\.$/);
    await dialog.getByText('Copy all text').click();
    assert.equal(await page.evaluate(() => window.copiedText), genetics);

    await page.route('**/pangram*', async (route) => {
        const request = route.request();
        if (request.method() === 'POST') {
            assert.equal(request.headers()['x-pangram-text'], fingerprint);
            assert.deepEqual(request.postDataJSON(), { percent: 99.8 });
            submissions++;
        }
        const json = submissions
            ? { state: 'scored', text, percent: 99.8, passed: true, checkedAt: new Date().toISOString() }
            : { state: 'unchecked', text, sha256: fingerprint };
        await route.fulfill({ json: { ...json, anagramInstalled: installed, sha256: fingerprint } });
    });
    const check = page.getByRole('button', { name: 'Check with Pangram' });
    const anagram = page.getByRole('button', { name: 'Check with Anagram', exact: true });
    await page.goto('/admin/concepts/normal-distribution/bell-curve');
    await check.waitFor();
    assert.equal(await anagram.count(), 0);
    await check.click();
    assert.equal(await dialog.getByText('Check with Anagram').count(), 0);
    await dialog.getByRole('button', { name: 'Close' }).click();
    installed = true;
    await page.goto('/concepts/normal-distribution?draft=1');
    await check.click();
    assert.equal(await dialog.getByLabel('Saved lesson text').inputValue(), text);
    await dialog.getByText('Copy all text').click();
    assert.equal(await page.evaluate(() => window.copiedText), text);
    assert.equal(await dialog.getByRole('link').getAttribute('href'), 'https://www.pangram.com/');
    await page.route('**/anagram*', async (route) => {
        checks++;
        const request = route.request();
        assert.equal(request.method(), 'POST');
        assert.equal(new URL(request.url()).search, '?draft=1');
        assert.equal(request.headers()['x-pangram-text'], fingerprint);
        await route.fulfill({
            json: {
                state: 'reviewed',
                verdict: 'Mixed',
                coverage: 1,
                aiShare: 0.45,
                ranges: [
                    { start: 0, end: 3, label: 'AA' },
                    { start: 23, end: 30, label: 'AG' },
                ],
            },
        });
    });
    await dialog.getByText('Check with Anagram').click();
    const highlighted = dialog.getByRole('region', { name: 'Anagram highlights' });
    await highlighted.waitFor();
    assert.equal(await highlighted.textContent(), text);
    assert.deepEqual(await highlighted.locator('mark').allTextContents(), ['All', 'Another']);
    await dialog.getByRole('button', { name: 'Next flag' }).click();
    await dialog.getByText('2 of 2 · AI-generated').waitFor();
    assert.equal(submissions, 0);
    await dialog.getByText('Show plain text').click();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await anagram.click();
    const standalone = page.getByRole('dialog', { name: 'Check with Anagram' });
    await standalone.getByRole('region', { name: 'Anagram highlights' }).waitFor();
    assert.equal(await standalone.getByLabel('Human (%)').count(), 0);
    assert.equal(checks, 2);
    await standalone.getByRole('button', { name: 'Close' }).click();
    await check.click();
    const input = dialog.getByLabel('Human (%)');
    assert.equal(await input.inputValue(), '');
    await input.fill('102');
    await dialog.getByText('Save score').click();
    await dialog.getByRole('alert').waitFor();
    assert.equal(submissions, 0);
    await input.fill('99.8%');
    const post = page.waitForRequest((r) => r.method() === 'POST');
    await dialog.getByText('Save score').click();
    assert.equal(new URL((await post).url()).search, '?draft=1');
    const score = page.getByText('Pangram · 99.8% human · Pass');
    await score.waitFor();
    await page.reload();
    await score.waitFor();
    await anagram.waitFor();
    assert.equal(await check.count(), 0);
    await score.click();
    await dialog.waitFor();
    assert.equal(await dialog.getByText('Save score').count(), 0);
    assert.equal(submissions, 1);
}

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({ baseURL: process.argv[2] ?? 'http://127.0.0.1:8100' });
        page.setDefaultTimeout(5000);
        await checkProductionCopy(page);
        await checkEditor(page);
        await checkLessonLocations(page);
        await checkPangram(page);
        console.log(engine.name() + ' editor undo, redo, and manual Pangram check passed');
    } finally {
        await browser.close();
    }
}
