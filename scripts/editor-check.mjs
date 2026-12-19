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

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({ baseURL: process.argv[2] ?? 'http://127.0.0.1:8100' });
        page.setDefaultTimeout(5000);
        await checkEditor(page);
        console.log(engine.name() + ' editor undo and redo passed');
    } finally {
        await browser.close();
    }
}
