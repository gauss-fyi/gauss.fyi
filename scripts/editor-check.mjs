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
        await route.fulfill({ json });
    });
    const check = page.getByRole('button', { name: 'Check with Pangram' });
    await page.goto('/admin/concepts/normal-distribution/bell-curve');
    await check.waitFor();
    await page.goto('/concepts/normal-distribution?draft=1');
    await check.click();
    assert.equal(await dialog.getByLabel('Saved lesson text').inputValue(), text);
    await dialog.getByText('Copy all text').click();
    assert.equal(await page.evaluate(() => window.copiedText), text);
    assert.equal(await dialog.getByRole('link').getAttribute('href'), 'https://www.pangram.com/');
    const input = dialog.getByLabel('Human (%)');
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
        await checkPangram(page);
        console.log(engine.name() + ' editor undo, redo, and manual Pangram check passed');
    } finally {
        await browser.close();
    }
}
