// Run against the local app after building assets. Install the browsers once
// with "npx playwright install chromium webkit". To check just published paths,
// pass the public sitemap as the second argument after the local app URL.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:8100';
const sitemap = await fetch(process.argv[3] ?? new URL('/sitemap.xml', base));
assert.ok(sitemap.ok, `Sitemap returned ${sitemap.status}`);
const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
assert.ok(paths.includes('/concepts/standard-deviation/spread'));

// A mouse drag doesn't catch a phone taking over the gesture to pan the page.
async function checkDeviationDrag(page) {
    const chart = page.getByRole('group', { name: 'Deviations from the sample mean', exact: true });
    const first = chart.getByRole('slider', { name: 'cat 1', exact: true });
    const value = async () => Number(await first.getAttribute('aria-valuenow'));
    const mean = chart.getByText(/^mean =/);
    const before = await value();
    const fixed = await mean.textContent();
    await chart.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const mark = await first.locator('g[transform]').first().boundingBox();
    const x = mark.x + mark.width / 2;
    const y = mark.y + mark.height / 2;
    const session = await page.context().newCDPSession(page);
    try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let dx = 10; dx <= 60; dx += 10) {
            await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y }] });
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const after = await first.locator('g[transform]').first().boundingBox();
        assert.ok(Math.abs(after.x - mark.x - 60) < 5, 'The cat should follow the entire drag');
        assert.ok(Math.abs(after.y - mark.y) < 1, 'The deviation row should stay still');
        assert.ok((await value()) > before);
        assert.equal(await mean.textContent(), fixed);
    } finally {
        await session.detach();
    }
}

async function touchDrag(session, x, y, dx, dy) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 5; i++) {
        const point = { x: x + (dx * i) / 5, y: y + (dy * i) / 5 };
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function checkCorrelationDrag(page) {
    const chart = page.getByRole('group', { name: /^Weight .*daily sleep/ });
    const slider = page.getByRole('slider', { name: 'Correlation', exact: true });
    await chart.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const session = await page.context().newCDPSession(page);
    try {
        const box = await chart.locator('rect.cursor-crosshair').boundingBox();
        await touchDrag(session, box.x + 6, box.y + 6, box.width - 12, box.height - 12);
        const r = Number(await slider.inputValue());
        assert.ok(r < 0 && r > -1, 'Drawing down should give a negative correlation with scatter');
        await page.getByRole('button', { name: '+1', exact: true }).tap();
        const cat = chart.getByRole('slider', { name: 'cat 5', exact: true });
        const mark = await cat.boundingBox();
        await touchDrag(session, mark.x + mark.width / 2, mark.y + mark.height / 2, 24, -55);
        assert.ok(Number(await slider.inputValue()) < 1, 'Dragging one cat should break the perfect fit');
    } finally {
        await session.detach();
    }
}

async function checkPeakDrag(page) {
    const curve = page.getByRole('img', { name: /^Curve centered at/ });
    const mean = page.getByRole('slider', { name: /^Mean / });
    const sd = page.getByRole('slider', { name: /^Standard deviation / });
    await curve.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const peak = curve.locator('..').locator('.cursor-move');
    const session = await page.context().newCDPSession(page);
    const pull = async (dx, dy) => {
        const box = await peak.boundingBox();
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await touchDrag(session, x, y, dx, dy);
    };
    try {
        await pull(5, -90);
        assert.equal(await sd.inputValue(), '0.1');
        const min = page.getByLabel('Minimum x', { exact: true });
        const max = page.getByLabel('Maximum x', { exact: true });
        const adjust = async (name, left, right) => {
            await page.getByRole('button', { name, exact: true }).tap();
            assert.equal(await min.inputValue(), left);
            assert.equal(await max.inputValue(), right);
        };
        await adjust('Decrease minimum x', '-5', '4');
        await adjust('Increase maximum x', '-5', '5');
        await adjust('Increase minimum x', '-4', '5');
        await adjust('Decrease maximum x', '-4', '4');
        await min.fill('-0.4');
        await min.press('Enter');
        await max.fill('0.4');
        await max.press('Enter');
        assert.equal(await min.inputValue(), '-0.4');
        assert.equal(await max.inputValue(), '0.4');
        await curve.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await pull(-5, 105);
        const widened = await sd.inputValue();
        assert.ok(Number(widened) > 1);
        assert.equal(Number(await max.inputValue()), 4 * Number(widened));
        assert.equal(Number(await min.inputValue()), -4 * Number(widened));
        assert.equal(await mean.inputValue(), '0');
        await pull(32, 6);
        assert.ok(Number(await mean.inputValue()) > 0);
        assert.equal(await sd.inputValue(), widened);
        await page.getByRole('button', { name: 'Reset', exact: true }).tap();
    } finally {
        await session.detach();
    }
}

async function checkPage(page, path, failures) {
    const response = await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
    assert.ok(response.ok(), `HTTP ${response.status()}`);
    await page.locator('header').first().waitFor();
    const next = page.getByRole('button', { name: 'Next', exact: true }).last();
    const stepPicker = page.getByRole('combobox', { name: 'Walkthrough step' });
    if (path.startsWith('/concepts/')) await page.locator('h2[id]').first().waitFor();

    const seen = new Set();
    let observedSample;
    let initialDots;
    let repeatedMean;
    let outsideNormalCutoffs;
    const sampleDots = () =>
        page
            .getByRole('img', { name: /Each orange dot represents one sampled cat/ })
            .locator('.fill-series-2')
            .evaluateAll((dots) => dots.map((dot) => dot.getAttribute('d')));
    while (true) {
        // Wait for the current step's fonts and ResizeObserver redraw.
        const { id, issues } = await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const id = document.querySelector('h2[id]')?.id ?? '';
            const issues = [];
            const width = document.documentElement.clientWidth;
            const excess = document.documentElement.scrollWidth - width;
            if (excess > 1) issues.push(`page overflows by ${excess}px`);
            // Check the chart against its own container, even when the page clips overflow.
            for (const chart of document.querySelectorAll('svg[width], canvas')) {
                const rect = chart.getBoundingClientRect();
                if (rect.width < 120 || chart.closest('svg svg, .katex')) continue;
                if (rect.left < -1 || rect.right > width + 1 || rect.width > chart.parentElement.clientWidth + 1) {
                    issues.push(
                        `${chart.tagName} spans ${Math.round(rect.left)}–${Math.round(rect.right)}px in a ${chart.parentElement.clientWidth}px container`,
                    );
                }
            }
            for (const el of document.querySelectorAll('button, input, select')) {
                if (!el.offsetWidth || el.closest('.sr-only')) continue;
                if (Math.min(el.offsetWidth, el.offsetHeight) < 24)
                    issues.push(
                        `small target: ${el.ariaLabel || el.textContent || el.type} (${el.offsetWidth}×${el.offsetHeight})`,
                    );
            }
            return { id, issues: [...new Set(issues)] };
        });
        if (page.viewportSize().width === 400 && page.context().browser().browserType() === chromium) {
            if (id === 'df-sample-sd') await checkDeviationDrag(page);
            if (id === 'direction-and-strength') await checkCorrelationDrag(page);
            if (id === 'the-normal-curve') await checkPeakDrag(page);
        }
        if (/^\/concepts\/(normal|t|beta|gamma|chi-square|weibull|cauchy)-distribution$/.test(path)) {
            const cutoff = page.getByRole('slider', { name: 'Cumulative probability cutoff', exact: true });
            const chart = page.getByRole('img', { name: /height of the CDF/ });
            const initial = await chart.getAttribute('aria-label');
            await cutoff.press('ArrowRight');
            assert.notEqual(await chart.getAttribute('aria-label'), initial);
            await cutoff.press('ArrowLeft');
            assert.equal(await chart.getAttribute('aria-label'), initial);
        }
        if (path === '/concepts/cauchy-distribution') {
            const location = page.getByRole('slider', { name: 'Location (x₀)' });
            await location.press('ArrowLeft');
            await page.getByRole('button', { name: 'Simulate 1,000', exact: true }).tap();
            const table = page.getByRole('table').first();
            assert.match(await table.getByRole('row', { name: /^Median / }).innerText(), /-0.5/);
            assert.match(await table.getByRole('row', { name: /^Mean / }).innerText(), /Undefined\s+-?[0-9]/);
            await page.getByRole('button', { name: 'Reset', exact: true }).tap();
            await page.getByRole('button', { name: 'Simulate 1,000', exact: true }).waitFor();
        }
        if (/^\/concepts\/(binomial|poisson|geometric)-distribution$/.test(path)) {
            const mass = page.getByRole('slider', { name: 'Probability mass function cutoff' });
            const cumulative = page.getByRole('slider', { name: 'Cumulative distribution function cutoff' });
            const initial = Number(await mass.getAttribute('aria-valuenow'));
            await cumulative.press('ArrowRight');
            assert.equal(Number(await mass.getAttribute('aria-valuenow')), initial + 1);
            await mass.press('ArrowLeft');
            assert.equal(Number(await cumulative.getAttribute('aria-valuenow')), initial);
        }
        if (path === '/concepts/law-of-large-numbers') {
            const panel = (name) => page.getByRole('region', { name, exact: true });
            const choose = (name) => page.getByRole('radio', { name, exact: true }).tap();
            const coin = panel('Coin flips');
            await coin.getByRole('button', { name: 'Add 1' }).tap();
            assert.match(await coin.innerText(), /Flips\s+11/);
            await choose('20-sided die');
            assert.equal(await coin.isVisible(), false);
            const die = panel('Die rolls');
            const faces = die.getByRole('button', { name: /^Face / });
            assert.equal(await faces.count(), 20);
            await faces.last().tap();
            assert.match(await die.innerText(), /Face 20 .* of 10 rolls/);
            await choose('Heights');
            await panel('Heights').getByRole('button', { name: 'Reset' }).tap();
            assert.match(await panel('Heights').innerText(), /People\s+0/);
            await choose('Incomes');
            const income = panel('Annual incomes');
            await income.getByRole('button', { name: 'Play' }).tap();
            await income.getByRole('button', { name: 'Pause' }).tap();
            if (page.viewportSize().width === 320) {
                await income.getByRole('button', { name: 'Play' }).tap();
                const restart = income.getByRole('button', { name: 'New run' });
                await restart.waitFor({ timeout: 20000 });
                assert.match(await income.innerText(), /People\s+1,000,000/);
                assert.equal(await income.getByRole('button', { name: 'Add 1' }).isDisabled(), true);
                await restart.tap();
                await income.getByRole('button', { name: 'Pause' }).tap();
                assert.doesNotMatch(await income.innerText(), /People\s+1,000,000/);
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
            }
            await income.getByRole('button', { name: 'Play' }).tap();
            await choose('Coin flips');
            assert.match(await coin.innerText(), /Flips\s+11/);
            await choose('Incomes');
            await income.getByRole('button', { name: 'Play' }).waitFor();
        }
        if (path === '/concepts/central-limit-theorem') {
            const standardized = page.getByRole('img', {
                name: /^Standardized sample mean for 10,000 samples compared with Standard normal/,
            });
            if (id === 'population-shape') {
                assert.equal(await stepPicker.locator('option').count(), 5);
                assert.equal(await page.getByRole('slider', { name: 'Population shape' }).count(), 0);
                const group = (name) => page.getByRole('group', { name, exact: true });
                const normal = group('Normal population');
                const skewed = group('Skewed population');
                const bimodal = group('Bimodal population');
                const commute = group('Zero-inflated population');
                const checked = async (panel, name) =>
                    assert.equal(
                        await panel.getByRole('radio', { name, exact: true }).getAttribute('aria-checked'),
                        'true',
                    );
                const curve = async (chart) => {
                    await chart.locator('g[stroke-dasharray] path.stroke-series-2').first().waitFor();
                    const path = await chart.locator('path.stroke-series-1').first().getAttribute('d');
                    assert.ok(path && !path.includes('NaN'));
                    return path;
                };
                const normalChart = normal.getByRole('img', {
                    name: /^Standardized sample mean for 1,000 samples compared with Standard normal/,
                });
                const skewChart = skewed.locator(standardized);
                const bimodalChart = bimodal.locator(standardized);
                await checked(normal, '1');
                await checked(skewed, '5');
                await checked(skewed, 'Heavy right skew');
                await checked(bimodal, '5');
                const initialNormal = await curve(normalChart);
                const initialBimodal = await curve(bimodalChart);
                const sampleCounts = normal.getByRole('radiogroup', { name: 'Number of samples' });
                await checked(sampleCounts, '1,000');
                for (const amount of ['10,000', '100,000', '1,000']) {
                    await sampleCounts.getByRole('radio', { name: amount, exact: true }).tap();
                    await checked(normal, '1');
                    const updated = await curve(
                        normal.getByRole('img', {
                            name: 'Standardized sample mean for ' + amount + ' samples compared with Standard normal',
                            exact: true,
                        }),
                    );
                    assert.notEqual(updated, initialNormal);
                }
                const afterCountChange = await curve(normalChart);
                await sampleCounts.getByRole('radio', { name: '1,000', exact: true }).tap();
                const repeatedCount = await curve(normalChart);
                assert.notEqual(repeatedCount, afterCountChange);
                await normal.getByRole('radio', { name: '2', exact: true }).tap();
                const refreshedNormal = await curve(normalChart);
                assert.notEqual(refreshedNormal, repeatedCount);
                let previous = await curve(skewChart);
                for (const name of ['Moderate right skew', 'Moderate left skew', 'Heavy left skew', '100']) {
                    await skewed.getByRole('radio', { name, exact: true }).tap();
                    const next = await curve(skewChart);
                    assert.notEqual(next, previous);
                    previous = next;
                }
                await skewed.getByRole('button', { name: 'Plot again' }).tap();
                assert.notEqual(await curve(skewChart), previous);
                assert.equal(await curve(normalChart), refreshedNormal);
                assert.equal(await curve(bimodalChart), initialBimodal);
                await bimodal.getByRole('radio', { name: '2', exact: true }).tap();
                assert.notEqual(await curve(bimodalChart), initialBimodal);
                const lottery = group('Daily lottery');
                await checked(lottery, '0.005%');
                await checked(lottery, '80');
                await checked(lottery, '1,000,000');
                const earnings = lottery.getByRole('img', {
                    name: /^Average daily earnings .*for 1,000,000 people compared with Normal approximation/,
                });
                const firstEarnings = await curve(earnings);
                await lottery.getByText('29,200', { exact: true }).waitFor();
                await lottery.getByText('$34.25', { exact: true }).waitFor();
                const earningsSummary = lottery.locator('dl').filter({ hasText: 'Mean error' });
                const daily = await earningsSummary.locator('dd').allTextContents();
                assert.equal(daily[0], '$50.00');
                await lottery.getByRole('radio', { name: 'Standardized', exact: true }).tap();
                const lotteryChart = lottery.getByRole('img', {
                    name: /^Standardized earnings for 1,000,000 people compared with Standard normal/,
                });
                await curve(lotteryChart);
                assert.deepEqual(await earningsSummary.locator('dd').allTextContents(), daily);
                await lottery.getByRole('radio', { name: 'Dollars per day', exact: true }).tap();
                assert.equal(await curve(earnings), firstEarnings);
                await lottery.getByRole('radio', { name: '0.5%', exact: true }).tap();
                await lottery.getByText('146.00', { exact: true }).waitFor();
                assert.notEqual(await curve(earnings), firstEarnings);
                assert.equal((await earningsSummary.locator('dd').allTextContents())[0], '$5,000.00');
                await lottery.getByRole('radio', { name: '0.005%', exact: true }).tap();
                await lottery.getByRole('radio', { name: '1', exact: true }).tap();
                assert.notEqual(await curve(earnings), firstEarnings);
                await lottery.getByText('365', { exact: true }).waitFor();
                await lottery.getByRole('radio', { name: '80', exact: true }).tap();
                await lottery.getByRole('radio', { name: '10,000', exact: true }).tap();
                const shorter = lottery.getByRole('img', { name: /^Average daily earnings .*for 10,000 people/ });
                const previousEarnings = await curve(shorter);
                await lottery.getByRole('button', { name: 'Simulate again' }).tap();
                assert.notEqual(await curve(shorter), previousEarnings);
                const changeCount = async (panel, amount) => {
                    const counts = panel.getByRole('radiogroup', { name: 'Number of samples' });
                    await counts.getByRole('radio', { name: amount, exact: true }).tap();
                    await checked(counts, amount);
                    return curve(
                        panel.getByRole('img', {
                            name: new RegExp('for ' + amount + ' samples compared with Standard normal'),
                        }),
                    );
                };
                await checked(commute, '25%');
                await checked(commute, '5');
                const commuteChart = commute.locator(standardized);
                let commuteCurve = await curve(commuteChart);
                for (const name of ['0%', '75%', '1']) {
                    await commute.getByRole('radio', { name, exact: true }).tap();
                    const next = await curve(commuteChart);
                    assert.notEqual(next, commuteCurve);
                    commuteCurve = next;
                }
                for (const panel of [skewed, bimodal, commute]) {
                    const first = await changeCount(panel, '1,000');
                    assert.notEqual(await changeCount(panel, '1,000'), first);
                }
                assert.equal(await curve(normalChart), refreshedNormal);
                const village = group('Standard error comparison');
                await checked(village, '5');
                const seCurves = async (count, size) => {
                    const chart = village.getByRole('img', {
                        name:
                            'True SE and estimated SE for ' +
                            count +
                            ' samples of size ' +
                            size +
                            ' compared with the standard normal density',
                    });
                    const paths = await Promise.all(
                        ['series-3', 'series-1', 'series-2'].map((tone) =>
                            chart
                                .locator('path.stroke-' + tone)
                                .first()
                                .getAttribute('d'),
                        ),
                    );
                    for (const path of paths) assert.ok(path && !path.includes('NaN'));
                    assert.notEqual(paths[0], paths[1]);
                    return paths;
                };
                await seCurves('100,000', 5);
                await village.getByRole('radio', { name: '10,000', exact: true }).tap();
                const initialCurves = await seCurves('10,000', 5);
                const meanSummary = async (panel) => {
                    const values = await panel
                        .locator('dl')
                        .filter({ hasText: 'Mean error' })
                        .locator('dd')
                        .allTextContents();
                    const [population, average, error] = values.map((value) =>
                        Number.parseFloat(value.replace('−', '-')),
                    );
                    const tolerance = 0.00016;
                    assert.ok(Math.abs(average - population - error) < tolerance, values.join(', '));
                    return values;
                };
                for (const panel of [normal, skewed, bimodal, commute]) await meanSummary(panel);
                await meanSummary(village);
                const shares = village.getByRole('table');
                assert.equal(await shares.getByRole('row').count(), 4);
                assert.equal(
                    await shares
                        .getByRole('row', { name: /^True SE/ })
                        .getByRole('cell')
                        .first()
                        .innerText(),
                    '0%',
                );
                await village.getByRole('radio', { name: '100', exact: true }).tap();
                const changedCurves = await seCurves('10,000', 100);
                assert.notEqual(changedCurves[0], initialCurves[0]);
                assert.notEqual(changedCurves[1], initialCurves[1]);
                await village.getByRole('button', { name: 'Simulate again' }).tap();
                assert.notDeepEqual(await seCurves('10,000', 100), changedCurves);
            } else if (id === 'standard-normal') {
                const pair = page.getByRole('group', { name: 'Sample means and standardized means', exact: true });
                const raw = pair.getByRole('img', { name: /^Sample mean for 1,000,000 samples compared with Normal/ });
                const scaled = pair.getByRole('img', {
                    name: /^Standardized sample mean for 1,000,000 samples compared with Standard normal/,
                });
                const occupied = (chart) =>
                    chart
                        .locator('rect')
                        .evaluateAll((nodes) => nodes.filter((node) => Number(node.getAttribute('height')) > 0).length);
                const selected = (name) => pair.getByRole('radio', { name, exact: true, checked: true }).waitFor();
                const press = (name) => pair.getByRole('button', { name, exact: true }).tap();
                await selected('5');
                await raw.waitFor();
                await scaled.waitFor();
                assert.ok((await occupied(raw)) > 50);
                assert.ok((await occupied(scaled)) > 40);
                await press('Play');
                await selected('10');
                await press('Pause');
                await pair.getByRole('radio', { name: '100', exact: true }).tap();
                await selected('100');
                await page.getByText(/^(Why v|V)ariance collapses as sample sizes increase toward infinity$/).waitFor();
                await page
                    .getByText('Why variance collapse does not happen on the standard normal curve', { exact: true })
                    .waitFor();
                if (page.viewportSize().width === 320 && page.context().browser().browserType() === chromium) {
                    await press('Play');
                    for (const n of ['1K', '10K', '100K', '1M', '10M', '100M']) await selected(n);
                } else {
                    await pair.getByRole('radio', { name: '100M', exact: true }).tap();
                    await selected('100M');
                }
                await pair.getByText('0.0029', { exact: true }).waitFor();
                assert.equal(await occupied(raw), 1);
                assert.ok((await occupied(scaled)) > 40);
                await press('Replay');
                await selected('5');
                await press('Pause');
                assert.equal(await page.locator('.katex-error').count(), 0);
            } else if (id === 'finite-variance') {
                const variance = page.getByRole('group', { name: 'Variance of the sample mean' });
                const means = variance.getByRole('img', { name: /^Sample mean for 1,000,000 samples/ });
                await means.waitFor();
                await variance.getByRole('radio', { name: '5', exact: true, checked: true }).waitFor();
                await variance.getByRole('button', { name: 'Play' }).tap();
                await variance.getByRole('radio', { name: '10', exact: true, checked: true }).waitFor();
                await variance.getByRole('radio', { name: '100M', exact: true }).tap();
                await variance.getByText('0.0029', { exact: true }).waitFor();
                assert.equal(await variance.getByRole('img').count(), 1);
                assert.equal(await page.getByRole('img', { name: /Standard Cauchy/ }).count(), 0);
                assert.equal(await page.locator('.katex-error').count(), 0);
            } else if (id === 'dependent-observations') {
                await page.getByRole('radio', { name: 'Account for groups' }).tap();
                await page.getByRole('img', { name: /Normal · SE = 0.155$/ }).waitFor();
                assert.equal(await page.locator('.katex-error').count(), 0);
            }
        }
        if (path === '/concepts/central-limit-theorem' && id === 'sample-means') {
            const shapes = page.getByRole('group', { name: 'Population shape presets' });
            const layout = await shapes.evaluate((group) => ({
                centers: Array.from(group.querySelectorAll('button'), (button) =>
                    Math.round(button.offsetTop + button.offsetHeight / 2),
                ),
                width: group.clientWidth,
                content: group.scrollWidth,
            }));
            assert.equal(layout.centers.length, 7);
            assert.ok(Math.max(...layout.centers) - Math.min(...layout.centers) <= 1);
            if (layout.width >= 672) assert.equal(layout.content, layout.width);
            await shapes.getByRole('button', { name: 'LOL' }).tap();
            const samples = page.getByRole('radiogroup', { name: 'Number of samples' });
            const size = page.getByRole('radiogroup', { name: 'Sample size' });
            const button = (name) => page.getByRole('button', { name, exact: true });
            assert.equal(
                await size.getByRole('radio', { name: '100', exact: true }).getAttribute('aria-checked'),
                'true',
            );
            assert.equal(await button('Calculate means').count(), 0);
            assert.equal(await button('Plot').count(), 0);
            assert.equal(
                await samples.getByRole('radio', { name: '10,000', exact: true }).getAttribute('aria-checked'),
                'true',
            );
            const populationMean = async () =>
                Number((await page.getByText(/^μ = /).last().textContent()).split(' = ')[1]);
            await button('Right-skewed').tap();
            const right = await populationMean();
            await button('Left-skewed').tap();
            assert.ok(right < 50 && Math.abs(right + (await populationMean()) - 100) < 0.001);
            await button('Flat').tap();
            await page.getByText('μ = 50.0000', { exact: true }).waitFor();
            await button('Draw samples').tap();
            await page.getByRole('button', { name: /^Sample 2 / }).tap();
            const values = page.getByRole('list', { name: 'Values in sample 2' }).getByRole('listitem');
            assert.equal(await values.count(), 100);
            const mean =
                (await values.allTextContents()).reduce((sum, text) => sum + Number(text.replace(/^\d+\./, '')), 0) /
                100;
            assert.equal(await button('Plot').count(), 0);
            await button('Calculate means').tap();
            const compare = button('Show normal curve');
            assert.equal(await compare.count(), 0);
            const cells = page
                .getByRole('row')
                .filter({ has: button('Use sample 2') })
                .getByRole('cell');
            assert.ok(Math.abs(Number(await cells.nth(1).textContent()) - mean) < 0.001);
            assert.equal(await cells.count(), 2);
            await button('Plot').tap();
            const chart = page.getByRole('img', { name: /Standardized means of 10,000 samples of size 100 compared/ });
            await compare.waitFor();
            assert.equal(await chart.count(), 0);
            await button('Show normal curve').tap();
            await chart.waitFor();
            const markers = page.locator('svg text').filter({ hasText: /^(Mean = 0|1 SD)$/ });
            assert.equal(await markers.count(), 2);
            await button('Hide normal curve').tap();
            await compare.waitFor();
            assert.equal(await markers.count(), 0);
            assert.equal(await chart.count(), 0);
            await button('Show normal curve').tap();
            await chart.waitFor();
            assert.equal(await page.locator('.katex-error').count(), 0);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            await size.getByRole('radio', { name: '2', exact: true }).tap();
            assert.equal(await button('Calculate means').count(), 0);
            assert.equal(await button('Plot').count(), 0);
            assert.equal(await chart.count(), 0);
            await size.getByRole('radio', { name: '1,000', exact: true }).tap();
            await button('Draw samples').tap();
            await page.getByRole('button', { name: /^Sample 1 / }).tap();
            assert.equal(
                await page.getByRole('list', { name: 'Values in sample 1' }).getByRole('listitem').count(),
                1000,
            );
        }
        if (path === '/concepts/correlation' && id === 'pearsons-r') {
            const generate = page.getByRole('button', { name: 'Generate data', exact: true });
            const table = page.getByRole('table', { name: 'Pearson’s r calculation' });
            assert.equal(await table.locator('tbody tr').count(), 9);
            const mean = table
                .getByRole('row', { name: /^Mean / })
                .getByRole('cell')
                .last();
            const coefficient = page.locator('output').first();
            assert.equal(await mean.textContent(), (await coefficient.textContent()).split(' = ')[1].replace('-', '−'));
            const pairs = page.getByRole('table').getByRole('cell');
            const before = await pairs.allTextContents();
            await generate.tap();
            assert.notDeepEqual(await pairs.allTextContents(), before);
            await page.getByText('Scattered', { exact: true }).tap();
            await page.getByText('Pearson’s r = 0.000', { exact: true }).waitFor();
            assert.equal(await mean.textContent(), '0.000');
        }
        if (path === '/concepts/correlation' && id === 'spearmans-rho') {
            const table = page.getByRole('table', { name: 'Spearman’s ranks' });
            await table.waitFor();
            assert.equal(await table.locator('tbody tr').count(), 9);
            const first = table.locator('tbody tr').first().getByRole('cell');
            await page.getByText('Pearson’s r = 0.000', { exact: true }).waitFor();
            assert.deepEqual((await first.allTextContents()).slice(1), ['1', '13.000', '4.5']);
            await page.getByRole('button', { name: 'Reversed', exact: true }).tap();
            await page.getByText('Spearman’s ρ = -1.000', { exact: true }).waitFor();
            await page.getByRole('button', { name: 'Curved', exact: true }).tap();
            await page.getByText('Spearman’s ρ = 1.000', { exact: true }).waitFor();
            assert.deepEqual((await first.allTextContents()).slice(1), ['1', '10.000', '1']);
            await page.getByRole('button', { name: 'Ties', exact: true }).tap();
            assert.equal(await table.getByRole('cell', { name: '2.5', exact: true }).count(), 2);
            const coefficient = await page.locator('output').first().textContent();
            await page.locator('a[href$="#pearsons-r"]').tap();
            await page.getByRole('table', { name: 'Pearson’s r calculation' }).waitFor();
            assert.equal(await page.locator('output').first().textContent(), coefficient);
            await next.tap();
            await table.waitFor();
            assert.equal(await table.getByRole('cell', { name: '2.5', exact: true }).count(), 2);
        }
        if (path === '/concepts/correlation' && id === 'phi') {
            const cats = page.getByRole('table', { name: 'Individual cats' });
            const outside = cats.getByRole('checkbox', { name: 'Cat 1, Goes outside', exact: true });
            const spayed = cats.getByRole('checkbox', { name: 'Cat 1, Spayed or neutered', exact: true });
            await outside.waitFor();
            assert.equal(await cats.getByRole('checkbox').count(), 18);
            const sums = () => cats.locator('tfoot td').allTextContents();
            const original = await sums();
            assert.deepEqual(original.slice(2), ['3', '6']);
            const counts = () =>
                page
                    .locator('.katex annotation')
                    .filter({ hasText: /^[abcd] = \d+$/ })
                    .allTextContents();
            assert.deepEqual(await counts(), ['a = 1', 'b = 5', 'c = 2', 'd = 1']);
            const contingency = page.getByRole('table', { name: 'Spayed or neutered?' });
            const expected = () =>
                contingency
                    .getByText(/^Expected:\s*\d/)
                    .locator('span')
                    .allTextContents();
            const margins = () => contingency.getByText(/^\d+(?:\.\d+)?%$/).allTextContents();
            assert.equal(await contingency.getByText('Observed:', { exact: true }).count(), 4);
            assert.deepEqual(await expected(), ['2', '4', '1', '2']);
            assert.deepEqual(await margins(), ['66.7%', '33.3%', '33.3%', '66.7%', '100%']);
            const example = page.locator('.katex-display annotation').filter({ hasText: /^E_a=/ });
            assert.equal(await example.textContent(), String.raw`E_a=\frac{6\times 3}{9}=2`);
            assert.equal(await outside.isChecked(), false);
            assert.equal(await spayed.isChecked(), true);
            await outside.tap();
            assert.deepEqual(await expected(), ['1.67', '3.33', '1.33', '2.67']);
            assert.equal(await example.textContent(), String.raw`E_a=\frac{5\times 3}{9}\approx 1.67`);
            assert.equal(await page.getByLabel('Goes outside (1), Yes', { exact: true }).inputValue(), '2');
            await spayed.tap();
            assert.deepEqual((await sums()).slice(2), ['4', '5']);
            assert.equal(await page.getByLabel('Goes outside (1), No', { exact: true }).inputValue(), '3');
            assert.equal(await page.getByText('φ = −0.550', { exact: true }).count(), 2);
            for (const reversed of [false, true]) {
                if (reversed) await page.getByRole('button', { name: 'Reverse 0 and 1' }).tap();
                for (const phi of [1, 0]) {
                    await page.getByRole('button', { name: `Phi = ${phi}`, exact: true }).tap();
                    assert.equal(await page.getByText(`φ = ${phi}.000`, { exact: true }).count(), 2);
                    assert.equal(await cats.getByRole('checkbox').count(), 18);
                    assert.deepEqual((await sums()).slice(0, 2), original.slice(0, 2));
                    const rows = await cats
                        .locator('tbody tr')
                        .evaluateAll((rows) =>
                            rows.map((row) => Array.from(row.querySelectorAll('input'), (input) => input.checked)),
                        );
                    const matching = rows.filter(([outside, fixed]) => outside === (fixed !== reversed)).length;
                    if (phi === 1) assert.equal(matching, 9);
                    else {
                        assert.ok(matching < 9);
                        const observed = await contingency
                            .locator('input')
                            .evaluateAll((inputs) => inputs.map((input) => input.value));
                        assert.deepEqual(await expected(), observed);
                    }
                }
            }
            await page.getByRole('button', { name: 'Reset', exact: true }).tap();
            await page.getByRole('button', { name: 'Reverse 0 and 1' }).tap();
            assert.equal(await spayed.isChecked(), true);
            assert.deepEqual(await counts(), ['a = 5', 'b = 1', 'c = 1', 'd = 2']);
            assert.deepEqual(await expected(), ['4', '2', '2', '1']);
            assert.equal(await page.getByText('φ = 0.500', { exact: true }).count(), 2);
            assert.deepEqual((await sums()).slice(2), ['3', '3']);
            const add = page.getByRole('button', { name: 'Add one to Indoor only (0), Yes', exact: true });
            const remove = page.getByRole('button', { name: 'Remove one from Indoor only (0), Yes', exact: true });
            await add.tap();
            assert.equal(await add.isDisabled(), true);
            assert.deepEqual(await counts(), ['a = 6', 'b = 0', 'c = 1', 'd = 2']);
            assert.equal(await cats.locator('tbody tr').count(), 9);
            assert.equal(await cats.getByRole('checkbox', { name: /Spayed or neutered/, checked: true }).count(), 7);
            assert.deepEqual(await sums(), [...original.slice(0, 2), '3', '2']);
            await remove.tap();
            assert.equal(await cats.getByRole('checkbox', { name: /Spayed or neutered/, checked: true }).count(), 6);
            await add.tap();
        }
        if (path === '/concepts/correlation' && id === 'cramers-v') {
            const cats = page.getByRole('table', { name: 'Individual cats' });
            const table = page.getByRole('table', { name: 'Where they live' });
            const indoor = table.getByLabel('Indoor only, Yes', { exact: true });
            const fixed = cats.getByRole('checkbox', { checked: true });
            assert.equal(await indoor.inputValue(), '6');
            assert.equal(await cats.getByRole('combobox').count(), 9);
            assert.equal(await fixed.count(), 7);
            assert.equal(await table.getByText('Observed:', { exact: true }).count(), 6);
            assert.deepEqual(await table.locator('tfoot td span').allTextContents(), [
                '66.7%',
                '22.2%',
                '11.1%',
                '100%',
            ]);
            await table.getByRole('button', { name: 'Add one to Both, Yes', exact: true }).tap();
            assert.equal(await fixed.count(), 8);
            await cats.getByRole('combobox').first().selectOption({ label: 'Outdoor only' });
            assert.equal(await indoor.inputValue(), '5');
            assert.equal(await table.getByLabel('Outdoor only, Yes', { exact: true }).inputValue(), '1');
            const details = page.getByText('Cramér’s V calculation', { exact: true });
            if (await details.isVisible()) await details.tap();
            const calculations = page.getByRole('table', { name: 'Cell calculations' });
            const sum = calculations.locator('tfoot td');
            assert.equal(await calculations.locator('tbody tr').count(), 6);
            for (const v of [0, 1]) {
                await page.getByRole('button', { name: `V = ${v}`, exact: true }).tap();
                assert.equal(await page.getByText(`V = ${v}.000`, { exact: true }).count(), 2);
                assert.equal(await sum.textContent(), String(9 * v));
                await page.getByRole('button', { name: 'Reverse 0 and 1' }).tap();
                assert.equal(await page.getByText(`V = ${v}.000`, { exact: true }).count(), 2);
            }
            await page.getByRole('button', { name: 'Reset', exact: true }).tap();
            assert.deepEqual(await calculations.locator('tbody td:last-child').allTextContents(), [
                '1/2',
                '1/6',
                '4/3',
                '1/4',
                '1/12',
                '2/3',
            ]);
            assert.equal(await sum.textContent(), '3');
            const substitution = page.locator('.katex-display annotation').filter({ hasText: /V &/ });
            assert.match(await substitution.textContent(), /9\\times\\min\(2-1,3-1\)/);
            assert.match(await substitution.textContent(), /9\\times\\min\(1,2\)/);
            assert.match(await substitution.textContent(), /\\approx 0\.577/);
            assert.equal(await page.getByText('V = 0.577', { exact: true }).count(), 2);
        }
        if (path === '/concepts/correlation' && id === 'other-methods') {
            assert.equal(await page.locator('a[href^="https://en.wikipedia.org/wiki/"]').count(), 8);
        }
        if (path === '/concepts/p-values' && id === 'null-hypotheses') {
            const count = page.getByText(/^Of our 10,000 simulated samples, [0-9,]+ had a mean/);
            const draw = page.getByRole('button', { name: 'Draw sample', exact: true });
            const sizes = page.getByRole('group', { name: 'Cats per sample presets' });
            const checkEmpty = async () => {
                assert.equal(
                    await page.getByRole('img', { name: /Each orange dot represents one sampled cat/ }).count(),
                    0,
                );
                assert.equal(await page.locator('dl').filter({ hasText: 'Sample SD' }).count(), 0);
                assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
                assert.equal(await count.count(), 0);
            };
            await checkEmpty();
            await sizes.getByRole('button', { name: '10', exact: true }).tap();
            await checkEmpty();
            await sizes.getByRole('button', { name: '20', exact: true }).tap();
            await draw.tap();
            await page.getByText(/How unusual is our sample mean/).waitFor();
            const dots = page
                .getByRole('img', { name: /Each orange dot represents one sampled cat/ })
                .locator('.fill-series-2');
            assert.equal(await dots.count(), 20);
            const firstDraw = await dots.evaluateAll((points) => points.map((point) => point.getAttribute('d')));
            await draw.tap();
            assert.equal(await dots.count(), 20);
            assert.notDeepEqual(
                await dots.evaluateAll((points) => points.map((point) => point.getAttribute('d'))),
                firstDraw,
            );
            await sizes.getByText('50', { exact: true }).tap();
            assert.equal(await dots.count(), 50);
            assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
            assert.equal(await count.count(), 0);
            initialDots = await sampleDots();
            observedSample = await page.locator('dl').filter({ hasText: 'Sample SD' }).innerText();
        }
        if (path === '/concepts/p-values' && id === 'sampling-distribution') {
            const count = page.getByText(/^Of our 10,000 simulated samples, [0-9,]+ had a mean/);
            await page.getByText(/10,000 samples of size 50/).waitFor();
            const simulate = page.getByRole('button', { name: 'Simulate 10,000 samples', exact: true });
            await simulate.waitFor();
            assert.equal(await count.count(), 0);
            assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
            assert.equal(await page.getByText(/That proportion,/).count(), 0);
            assert.equal(await page.getByRole('button', { name: 'Simulate again' }).count(), 0);
            await simulate.tap();
            await count.waitFor();
            assert.equal(await page.getByRole('button', { name: 'Draw sample', exact: true }).count(), 0);
            assert.equal(await page.getByRole('img', { name: /^Sampling distribution of the mean/ }).count(), 0);
            const shaded = page.getByRole('img', { name: /^Simulated sample means under the null hypothesis/ });
            assert.equal(await shaded.locator('line.stroke-ink').count(), 2);
            const checkResult = async (description = 'in both tails') => {
                await count.waitFor();
                const extreme = await count.locator('strong').first().innerText();
                const hits = Number(extreme.replaceAll(',', ''));
                assert.ok((await shaded.getAttribute('aria-label')).includes(extreme + ' ' + description));
                await page.getByText('That proportion, ' + (hits / 100).toFixed(2) + '%').waitFor();
                if (hits) await page.getByText('p ≈ ' + (hits / 10000).toFixed(4)).waitFor();
            };
            await checkResult();
            await page.locator('a[href="/concepts/sampling-distribution/sample-means#many-samples"]').waitFor();
            assert.equal(await shaded.getByText(/^x̄ = /).count(), 1);
            const observed = await shaded.getByText(/^x̄ = /).textContent();
            assert.ok(observedSample.includes(observed.slice('x̄ = '.length)));
            const histogram = () =>
                page.locator('figure canvas').evaluate((canvas) => {
                    const { width, height } = canvas;
                    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
                    // Ignore bar color when comparing the underlying simulated distribution.
                    const heights = Array.from({ length: width }, () => 0);
                    for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) heights[Math.floor(i / 4) % width]++;
                    return heights;
                });
            const first = await histogram();
            await page.getByRole('button', { name: 'Km', exact: true }).tap();
            const alternatives = page.getByRole('radiogroup', { name: 'Alternative hypothesis' });
            assert.deepEqual(await alternatives.getByRole('radio').allTextContents(), [
                'One-sided test (< 3.2187 km)',
                'Two-sided test (≠ 3.2187 km)',
                'One-sided test (> 3.2187 km)',
            ]);
            await page.getByRole('button', { name: 'Miles', exact: true }).tap();
            for (const [label, description] of [
                ['One-sided test (< 2 mi)', 'at or below'],
                ['One-sided test (> 2 mi)', 'at or above'],
            ]) {
                await page.getByRole('radio', { name: label, exact: true }).tap();
                await checkResult(description);
                assert.equal(await shaded.locator('line.stroke-ink').count(), 1);
                assert.equal(await shaded.getByText(/^x̄ = /).textContent(), observed);
                await page.getByText('one-sided p-value', { exact: true }).waitFor();
            }
            await page.getByRole('radio', { name: 'Two-sided test (≠ 2 mi)', exact: true }).tap();
            await checkResult();
            assert.deepEqual(await histogram(), first);
            await page.getByRole('button', { name: 'Simulate again' }).tap();
            await checkResult();
            assert.notDeepEqual(await histogram(), first);
            repeatedMean = (await shaded.getByText(/^x̄ = /).textContent()).slice('x̄ = '.length);
        }
        if (path === '/concepts/p-values' && id === 'calculating-a-p-value') {
            const sample = page.locator('dl').filter({ hasText: 'Sample SD' });
            assert.notDeepEqual(await sampleDots(), initialDots);
            assert.equal(await sample.locator('dd').first().innerText(), repeatedMean);
            observedSample = await sample.innerText();
            const plot = page.getByRole('img', { name: /^Two-sided t test with 49 degrees/ });
            await plot.waitFor();
            const before = await plot.getAttribute('aria-label');
            const slider = page.getByRole('slider', { name: 'Hypothesized mean' });
            await slider.press('End');
            await page.getByText('p < 0.0001', { exact: true }).waitFor();
            const decision = page.getByRole('status').filter({ hasText: 'our p-value' });
            assert.match(await decision.innerText(), /0\.05, so we reject/);
            const levels = page.getByRole('radiogroup', { name: 'Compare significance levels' });
            await levels.getByRole('radio', { name: '0.001' }).tap();
            assert.match(await decision.innerText(), /0\.001, so we reject/);
            const setup = page.getByRole('radiogroup', { name: 'Significance level', exact: true });
            assert.equal(await setup.getByRole('radio', { checked: true }).innerText(), '0.001');
            assert.equal(await sample.innerText(), observedSample);
            await page.getByRole('button', { name: 'Reset mean' }).tap();
            assert.equal(await plot.getAttribute('aria-label'), before);
        }
        if (path === '/concepts/confidence-intervals' && id === 'sampling-distribution') {
            const chart = page.getByRole('img', { name: /^Sample means for 20 cats/ });
            const draws = page.getByText('10,000 samples', { exact: true });
            await draws.waitFor();
            await page.getByText('10,000 samples of size 20').waitFor();
            const reveal = page.locator('details').filter({ hasText: 'divide the width by 4' });
            if (await reveal.count()) await reveal.locator('summary').tap();
            const checkRanges = async () => {
                const plot = page.getByRole('img', { name: /^Sample means for / });
                const label = await plot.getAttribute('aria-label');
                assert.doesNotMatch(label, /normal curve|±|1 SD|99%|68%/);
                const [, width, unit, lower, upper] = label.match(
                    /95% · Width = ([\d.]+) (mi|km), ([\d.]+) \2, ([\d.]+) \2/,
                );
                assert.ok(Math.abs(upper - lower - Number(width)) < 0.00016);
                const values = await page
                    .locator('p')
                    .filter({ hasText: /÷ 4 ≈|standard deviation of the sampling distribution in our simulation is/i })
                    .locator('strong')
                    .allTextContents();
                assert.equal(values.length, 2);
                assert.ok(Math.abs(parseFloat(values[0]) - width / 4) < 0.00007);
                assert.ok(values.every((v) => v.endsWith(unit)));
            };
            await page.getByText(/lowest 250 and the highest 250/).waitFor();
            await checkRanges();
            const colors = await chart.evaluate((svg) => {
                const canvas = svg.parentElement.querySelector('canvas');
                const { width, height } = canvas;
                const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
                const [lo, hi] = [...svg.querySelectorAll('line.stroke-ink')].map(
                    (line) => (line.x1.baseVal.value * width) / svg.width.baseVal.value,
                );
                const regions = [new Set(), new Set(), new Set()];
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] < 200) continue;
                    const x = (i / 4) % width;
                    if (Math.abs(x - lo) < 2 || Math.abs(x - hi) < 2) continue;
                    regions[x < lo ? 0 : x < hi ? 1 : 2].add(data[i] > data[i + 2] ? 'red' : 'blue');
                }
                return regions.map((region) => [...region]);
            });
            assert.deepEqual(colors, [['red'], ['blue'], ['red']]);
            const original = await chart.getAttribute('aria-label');
            assert.equal(await page.getByRole('group', { name: 'Population shape presets' }).count(), 0);
            assert.equal(
                await page
                    .locator('a[href="https://www.birmingham.ac.uk/news-archive/2013/the-secret-life-of-the-cat"]')
                    .count(),
                1,
            );
            await page.getByRole('slider', { name: 'Population shape' }).press('ArrowUp');
            await page.getByRole('img', { name: original, exact: true }).waitFor({ state: 'detached' });
            await draws.waitFor();
            assert.notEqual(await chart.getAttribute('aria-label'), original);
            const sizes = page.getByRole('group', { name: 'Cats per sample presets' });
            await sizes.getByRole('button', { name: '50', exact: true }).tap();
            await page.getByRole('img', { name: /^Sample means for 50 cats/ }).waitFor();
            await page.getByText('10,000 samples of size 50').waitFor();
            await draws.waitFor();
            await checkRanges();
            await page.getByRole('button', { name: 'Km', exact: true }).tap();
            await checkRanges();
            const counts = page.getByRole('radiogroup', { name: 'Samples to draw' });
            await counts.getByRole('radio', { name: '200', exact: true }).tap();
            await page.getByText('200 samples of size 50').waitFor();
            await page.getByText('200 samples', { exact: true }).waitFor();
            await page.getByText(/lowest 5 and the highest 5/).waitFor();
            await checkRanges();
            await counts.getByRole('radio', { name: '10K', exact: true }).tap();
            await draws.waitFor();
            await checkRanges();
            await page.getByRole('button', { name: 'Redraw', exact: true }).tap();
            await draws.waitFor();
        }
        if (path === '/concepts/confidence-intervals' && id === 'interval-properties') {
            const coverage = page.getByRole('region', { name: 'Normal population coverage' });
            await coverage.waitFor();
            assert.equal(await page.getByRole('region', { name: /population coverage/ }).count(), 1);
            const sizes = coverage.getByRole('group', { name: 'Sample size for repeated samples' });
            await sizes.getByRole('button', { name: '20', exact: true }).tap();
            const history = coverage.getByRole('region', { name: 'Sample interval history' });
            await history.getByRole('button', { name: /^Sample 1, 95% CI/ }).waitFor();
            const newRun = coverage.getByRole('button', { name: 'New Run', exact: true });
            assert.equal(await newRun.count(), 0);
            const coverageLevels = coverage.getByRole('group', { name: 'Confidence level for repeated samples' });
            await coverage.getByRole('button', { name: 'Add 100', exact: true }).tap();
            await coverage.getByText(/Sample 101 · n = 20/).waitFor();
            await coverage.getByText(/Entirely below μ/).waitFor();
            await coverage.getByText(/Entirely above μ/).waitFor();
            await coverage.getByText('5% target', { exact: true }).waitFor();
            await history.getByRole('button', { name: /^Sample 100, 95% CI/ }).tap();
            await coverage.getByText(/Sample 100 · n = 20/).waitFor();
            await coverage.getByRole('button', { name: 'Show 10,000' }).tap();
            await coverage.getByText(/of 10,000 contain μ/).waitFor({ timeout: 20000 });
            const histogram = coverage.getByRole('img', { name: /^Histogram of 10,000 t-statistics/ });
            await histogram.waitFor();
            assert.match(await histogram.getAttribute('aria-label'), /19 degrees of freedom.*±2.093/);
            await coverage.getByRole('columnheader', { name: '2.5th', exact: true }).waitFor();
            await coverageLevels.getByRole('button', { name: '90' }).tap();
            await coverage.getByText('10% target', { exact: true }).waitFor();
            await coverage.getByRole('columnheader', { name: '5th', exact: true }).waitFor();
            assert.match(await histogram.getAttribute('aria-label'), /±1.729/);
            await history.getByRole('button', { name: /^Sample 10,000, 90% CI/ }).waitFor();
            await history.evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
            await history.getByRole('button', { name: /^Sample 1, 90% CI/ }).tap();
            await coverage.getByText(/Sample 1 · n = 20/).waitFor();
            await newRun.tap();
            await coverage.getByText(/Sample 10,000 · n = 20/).waitFor();
            await newRun.waitFor();
            await coverage.getByText('10% target', { exact: true }).waitFor();
            await coverageLevels.getByRole('button', { name: '95', exact: true }).tap();
            await sizes.getByRole('button', { name: '50', exact: true }).tap();
            await coverage.getByText(/Sample 1 · n = 50/).waitFor();
        }
        if (path === '/concepts/confidence-intervals' && id === 'constructing-intervals') {
            const reference = page.getByRole('img', { name: /^Student’s t reference curve with / });
            await reference.waitFor();
            const guides = await reference
                .locator('line[stroke-dasharray="0.5 4"]')
                .evaluateAll((lines) => lines.map((line) => line.x1.baseVal.value).sort((a, b) => a - b));
            assert.equal(guides.length, 7);
            assert.ok(Math.abs(guides[3] - (guides[0] + guides[6]) / 2) < 0.01);
            assert.match(
                await reference.getAttribute('aria-label'),
                /49 df.*±3 SE \(99.58%\).*±2 SE \(94.89%\).*±1 SE \(67.78%\)/,
            );
            const estimate = page.getByRole('img', { name: /^Student’s t curve with / });
            await estimate.waitFor();
            const sample = page.locator('dl').filter({ hasText: 'Sample SD' }).locator('dd');
            const checkInterval = async (n, level, critical) => {
                const label = await estimate.getAttribute('aria-label');
                assert.ok(label.includes('with ' + (n - 1) + ' df'));
                assert.ok(label.includes(level + '% CI (±' + +critical.toFixed(4) + ' SE)'));
                const [mean, sd] = (await sample.allTextContents()).map(parseFloat);
                const interval = await page.getByText('Here, the ' + level + '% confidence interval is').innerText();
                const [, low, high] = interval.match(/\(([\d.-]+) km, ([\d.-]+) km\)/);
                assert.ok(label.includes(low + ' km, ' + high + ' km'));
                const bounds = page.locator('dl').filter({ hasText: 'Lower bound' });
                assert.deepEqual(await bounds.locator('dd').allTextContents(), [low + ' km', high + ' km']);
                const margin = (critical * sd) / Math.sqrt(n);
                assert.ok(Math.abs(mean - margin - low) < 0.0002);
                assert.ok(Math.abs(mean + margin - high) < 0.0002);
            };
            await checkInterval(50, 95, 2.009575);
            const initial = await sample.allTextContents();
            await page.getByRole('button', { name: 'Draw Sample', exact: true }).tap();
            assert.notDeepEqual(await sample.allTextContents(), initial);
            await checkInterval(50, 95, 2.009575);
            const curveSizes = page.getByRole('group', { name: 'Cats per sample for the t curve' });
            await curveSizes.getByRole('button', { name: '50', exact: true, pressed: true }).waitFor();
            await curveSizes.getByRole('button', { name: '20', exact: true }).tap();
            const sampleSizes = page.getByRole('group', { name: 'Cats per sample presets' });
            await sampleSizes.getByRole('button', { name: '20', exact: true, pressed: true }).waitFor();
            await checkInterval(20, 95, 2.093024);
            const levels = page.getByRole('group', { name: 'Confidence level (%) presets' });
            const curveBox = await estimate.boundingBox();
            const levelBox = await levels.boundingBox();
            const boundsBox = await page.locator('dl').filter({ hasText: 'Lower bound' }).boundingBox();
            assert.ok(levelBox.y >= curveBox.y + curveBox.height);
            assert.ok(levelBox.y + levelBox.height <= boundsBox.y);
            await levels.getByRole('button', { name: '99', exact: true }).tap();
            await checkInterval(20, 99, 2.860935);
            assert.match(await reference.getAttribute('aria-label'), /19 df.*±2 SE \(94.00%\)/);
            await page.getByText(/With 19 degrees of freedom, 94.00% of the area/).waitFor();
            await page.getByText(/critical value .* for a 99% confidence interval is .*2.8609/).waitFor();
            await page.locator('summary').filter({ hasText: 'Why do we divide the SD' }).tap();
            assert.doesNotMatch(await page.locator('body').innerText(), /\[\[|\{\{/);
        }
        if (path === '/concepts/t-distribution') {
            const areas = page.locator('section output').filter({ hasText: 'Normal' });
            const area = areas.first();
            await area.waitFor();
            assert.match(await area.textContent(), /−1 ≤ score ≤ 1.*t 62.61%.*Normal 68.27%/);
            assert.equal(await page.getByRole('slider', { name: /^(From|To)$/ }).count(), 0);
            await page.getByRole('slider', { name: 'Upper endpoint' }).first().press('ArrowRight');
            assert.match(await area.textContent(), /−1 ≤ score ≤ 1.05/);
            await page.getByRole('button', { name: 'Middle 95%' }).tap();
            assert.match(await area.textContent(), /2.7764.*t 95.00%.*Normal 99.45%/);
            const presets = page.getByRole('group', { name: 'Degrees of freedom presets' });
            await presets.first().getByText('1', { exact: true }).tap();
            await presets.last().getByRole('button', { name: '1', exact: true, pressed: true }).waitFor();
            await page.getByRole('button', { name: '−1 and 1' }).tap();
            assert.match(await area.textContent(), /t 50.00%.*Normal 68.27%/);
            await page.getByRole('button', { name: 'Middle 99%' }).tap();
            assert.match(await area.textContent(), /63.6567.*t 99.00%/);
            await presets.last().getByText('19', { exact: true }).tap();
            assert.match(await area.textContent(), /2.8609.*t 99.00%/);
            const animation = page.getByRole('group', { name: /^Student’s t distribution/ }).last();
            const animatedArea = areas.last();
            const initial = /−1.96 ≤ score ≤ 1.96.*t 69.97%.*Normal 95.00%/;
            assert.equal(await areas.count(), 2);
            assert.match(await animatedArea.textContent(), initial);
            await animation.getByRole('slider', { name: 'Lower endpoint' }).press('ArrowLeft');
            await animation.getByRole('slider', { name: 'Upper endpoint' }).press('ArrowRight');
            assert.match(await animatedArea.textContent(), /−1.97 ≤ score ≤ 1.97.*Normal 95.12%/);
            // With reduced motion enabled, Play goes straight to the last frame.
            await page.getByRole('button', { name: 'Play', exact: true }).tap();
            assert.match(await animation.getAttribute('aria-label'), /df = 5116\)/);
            assert.match(await animatedArea.textContent(), /−1.97 ≤ score ≤ 1.97.*t 95.11%.*Normal 95.12%/);
            await page.getByRole('button', { name: 'Reset', exact: true }).tap();
            await page.getByRole('button', { name: 'Play', exact: true }).tap();
            assert.match(await animatedArea.textContent(), /t 95.00%.*Normal 95.00%/);
            await page.getByRole('slider', { name: 'Degrees of freedom' }).nth(1).press('ArrowLeft');
            assert.match(await animatedArea.textContent(), /t 94.99%.*Normal 95.00%/);
            await page.getByRole('button', { name: 'Reset', exact: true }).tap();
            assert.match(await animation.getAttribute('aria-label'), /df = 1\)/);
            assert.match(await animatedArea.textContent(), initial);
            assert.match(await area.textContent(), /2.8609.*t 99.00%/);
            assert.doesNotMatch(await page.locator('body').innerText(), /\[\[|\{\{|<- link/);
        }
        if (path === '/concepts/why-t') {
            const button = (name) => page.getByRole('button', { name, exact: true });
            const rates = () =>
                page
                    .getByRole('img', { name: / rejections:/ })
                    .evaluateAll((bars) => bars.map((bar) => bar.getAttribute('aria-label')));
            assert.doesNotMatch(await page.locator('body').innerText(), /\[\[|\{\{|whisker|placebo|Type I error/);
            if (id === 'sample-means') {
                await button('Draw sample').waitFor();
                await page.getByText('0 samples of 20 cats', { exact: true }).waitFor();
                await button('Draw sample').tap();
                await page.getByText('1 sample of 20 cats', { exact: true }).waitFor();
                const first = await rates();
                await button('Km').tap();
                assert.match(await page.locator('body').innerText(), /3.22 km per day/);
                assert.deepEqual(await rates(), first);
                await page
                    .getByRole('group', { name: 'Cats per sample presets' })
                    .getByText('5', { exact: true })
                    .tap();
                await page.getByText('0 samples of 5 cats', { exact: true }).waitFor();
                await button('Play').tap();
                await page.getByText('1,000,000 samples of 5 cats', { exact: true }).waitFor();
                const villageRates = await rates();
                assert.equal(villageRates.length, 2);
                assert.match(villageRates[0], /^Normal · ±1\.96/);
                assert.match(villageRates[1], /^Student’s t · ±2\.776/);
                const [normal, student] = villageRates.map((rate) => Number(rate.match(/(\d+\.\d+)%/)[1]));
                assert.ok(normal > 10 && normal < 15);
                assert.ok(student > 3 && student < 7);
            } else if (id === 'sample-size') {
                const seFigure = page.getByRole('figure', { name: 'Effect of estimating the standard error' });
                const estimate = seFigure.getByRole('slider');
                await estimate.waitFor();
                assert.equal(await estimate.getAttribute('aria-valuetext'), '0%, t = 1.50');
                const graph = seFigure.getByRole('img');
                assert.match(await graph.textContent(), /SE 0%1\.50 \(0%\)/);
                assert.doesNotMatch(await graph.textContent(), /SE [−+]50%/);
                assert.equal(await seFigure.getByRole('button').count(), 2);
                assert.equal(await button('True SE').getAttribute('aria-pressed'), 'true');
                await button('50% off').tap();
                assert.equal(await button('50% off').getAttribute('aria-pressed'), 'true');
                const changes = seFigure.locator('output strong');
                assert.deepEqual(await changes.allTextContents(), ['−50%', '+100%', '+50%', '−33.3%']);
                assert.match(await graph.textContent(), /SE −50%3.00 \(\+100%\).*SE \+50%1.00 \(−33\.3%\)/);
                await estimate.press('ArrowLeft');
                assert.equal(await estimate.getAttribute('aria-valuenow'), '49');
                assert.match(await graph.textContent(), /SE −49%2.94 \(\+96.1%\).*SE \+49%1.01 \(−32.9%\)/);
                await estimate.press('Home');
                await estimate.press('ArrowRight');
                assert.deepEqual(await changes.allTextContents(), ['−59%', '+143.9%', '+59%', '−37.1%']);
                await button('True SE').tap();
                assert.deepEqual(await changes.allTextContents(), ['0%', '0%']);
                assert.equal(await estimate.getAttribute('aria-valuenow'), '0');
                assert.match(await graph.textContent(), /SE 0%1\.50 \(0%\)/);
                assert.doesNotMatch(await graph.textContent(), /SE [−+]50%/);
                const table = page.getByRole('table', { name: /Expected rejection rates/ });
                await table.waitFor();
                assert.equal(await table.locator('tbody tr').count(), 6);
                assert.deepEqual(await table.locator('tbody tr').first().locator('td').allTextContents(), [
                    '12.16%',
                    '5.00%',
                    '+7.16',
                ]);
                assert.equal(await table.getByRole('button').count(), 0);
                const nextPage = page.locator('p').filter({ hasText: /^On the next page, we explain/ });
                assert.equal(await nextPage.locator('em').textContent(), 'how');
                const consequence = page.getByText(/^The practical consequence/);
                assert.equal(await consequence.getAttribute('role'), null);
                assert.equal(await consequence.locator('strong').count(), 0);
            } else {
                assert.equal(id, 'critical-values');
                const sim = page.getByRole('figure', { name: 'Finding the t critical value by simulation' });
                const chart = sim.getByRole('img');
                const products = page.getByRole('figure', { name: 'Simulated ratios and products' });
                const df = products.getByRole('group', { name: 'Degrees of freedom' });
                const area = sim.getByRole('radiogroup', { name: 'Significance level' });
                const test = sim.getByRole('radiogroup', { name: 'Test' });
                const verify = async (exact, percentile = '95th') => {
                    await chart.waitFor();
                    const text = await sim.locator('output').innerText();
                    assert.ok(text.includes('Exact t cutoff ' + exact), text + ' expected ' + exact);
                    const label = await chart.getAttribute('aria-label');
                    assert.ok(label.includes(percentile + ' percentile'), label);
                    const number = (value) => Number(value.replace('±', '').replace('−', '-'));
                    const simulated = label.match(/≈ (−?[\d.]+)\. /)[1];
                    assert.ok(Math.abs(number(simulated) - number(exact)) < 0.06, text);
                    assert.ok(text.includes('Simulated cutoff ' + (exact.startsWith('±') ? '±' : '') + simulated));
                    return chart.locator('rect').evaluateAll((bars) => bars.map((bar) => bar.getAttribute('height')));
                };
                await verify('±2.093');
                const plots = products.getByRole('img');
                assert.equal(await plots.count(), 2);
                assert.match(await plots.first().getAttribute('aria-label'), /σ\/s with its theoretical curve/);
                assert.match(await plots.last().getAttribute('aria-label'), /t-statistics with its theoretical curve/);
                const curvePaths = () =>
                    plots.evaluateAll((plots) =>
                        plots.map((plot) => plot.querySelector('rect ~ g path')?.getAttribute('d')),
                    );
                const initialCurves = await curvePaths();
                assert.ok(initialCurves.every((path) => path && !/NaN|Infinity/.test(path)));
                const samples = products.getByRole('table', { name: 'First five simulated samples' });
                const rows = samples.locator('tbody tr');
                assert.equal(await rows.count(), 5);
                assert.equal(await samples.locator('thead th').count(), 6);
                assert.ok(await samples.evaluate((t) => t.clientWidth <= t.parentElement.clientWidth + 1));
                const verifySE = async (n) => {
                    const metric = (await samples.locator('thead').textContent()).includes('(km)');
                    const trueSE = metric ? 0.3218688 : 0.2;
                    const sigma = Number(await rows.first().locator('td').nth(1).textContent());
                    assert.ok(Math.abs(sigma - trueSE * Math.sqrt(n)) < 0.00051);
                };
                await verifySE(20);
                for (const sample of await rows.all()) {
                    const [z, sigma, s, ratio, product] = (await sample.locator('td').allTextContents()).map((v) =>
                        Number(v.replace('−', '-')),
                    );
                    // Each displayed factor can differ from its full-precision value by 0.0005.
                    assert.ok(Math.abs(s * ratio - sigma) < 0.00051 * (1 + s + ratio));
                    assert.ok(Math.abs(z * ratio - product) < 0.00051 * (1 + Math.abs(z) + ratio));
                }
                assert.match(await chart.getAttribute('aria-label'), /absolute t-statistics.*5% above/);
                await df.getByRole('button', { name: '4', exact: true }).tap();
                const initial = await verify('±2.776');
                await verifySE(5);
                const firstDraws = await rows.allTextContents();
                assert.notDeepEqual(await curvePaths(), initialCurves);
                await sim.locator('summary').tap();
                assert.equal(await area.getByRole('radio', { checked: true }).innerText(), '0.05');
                await test.getByRole('radio', { name: 'One-sided (left)' }).tap();
                await verify('−2.132', '5th');
                assert.match(await chart.getAttribute('aria-label'), /5% below/);
                await test.getByRole('radio', { name: 'One-sided (right)' }).tap();
                await verify('2.132');
                await test.getByRole('radio', { name: 'Two-sided' }).tap();
                await area.getByRole('radio', { name: '0.01', exact: true }).tap();
                await verify('±4.604', '99th');
                await area.getByRole('radio', { name: '0.05', exact: true }).tap();
                assert.deepEqual(await verify('±2.776'), initial);
                assert.deepEqual(await rows.allTextContents(), firstDraws);
                await df.getByRole('button', { name: '10', exact: true }).tap();
                const previous = await verify('±2.228');
                const previousDraws = await rows.allTextContents();
                const previousCurves = await curvePaths();
                await button('Simulate again').tap();
                assert.notDeepEqual(await verify('±2.228'), previous);
                assert.notDeepEqual(await rows.allTextContents(), previousDraws);
                assert.deepEqual(await curvePaths(), previousCurves);
                await df.getByRole('button', { name: '100', exact: true }).tap();
                await verify('±1.984');
                await verifySE(101);
                await area.getByRole('radio', { name: '0.001', exact: true }).tap();
                await verify('±3.390', '99.9th');
                assert.match(await chart.getAttribute('aria-label'), /0\.1% above/);

                const details = page
                    .locator('details')
                    .filter({ hasText: 'Calculating the critical values without simulation' });
                await details.locator('summary').tap();
                assert.equal(await details.locator('.katex-error').count(), 0);
                await details.locator('summary').tap();
            }
        }
        if (path === '/concepts/why-t/cat-whiskers' && id === 'from-z-to-t') {
            const scores = page.getByRole('img', { name: /^[zt] histogram/ });
            await scores.last().waitFor();
            assert.equal(await scores.count(), 2);
            const rates = page.locator('output').filter({ hasText: 'Outside' });
            outsideNormalCutoffs = Number.parseFloat(await rates.last().locator('strong').textContent());
            assert.ok(outsideNormalCutoffs > Number.parseFloat(await rates.first().locator('strong').textContent()));
        }
        if (path === '/concepts/why-t/cat-whiskers' && id === 'confidence-intervals') {
            const differences = page.getByRole('button', { name: /Show differences/ });
            await differences.waitFor();
            const intervals = page.getByRole('img', { name: /confidence intervals for mean whisker length/ });
            const missed = Number((await intervals.first().getAttribute('aria-label')).match(/(\d+) of 10000/)[1]);
            assert.equal(missed / 100, outsideNormalCutoffs);
            await differences.tap();
            assert.equal(await intervals.first().locator('g.text-red').count(), 8);
            assert.equal(await intervals.last().locator('g.text-red').count(), 0);
            await page.getByRole('group', { name: 'Cats per sample presets' }).getByText('20', { exact: true }).tap();
            await page.getByText('95% CI · ±2.093 SE', { exact: true }).waitFor();
            await differences.waitFor();
        }
        if (path === '/concepts/normal-distribution') {
            await page.getByText('Probability between', { exact: true }).waitFor();
            const plot = page.getByRole('img', { name: /^Curve centered at/ });
            const probability = page.locator('section output').filter({ hasText: /^≈/ });
            await plot.getByText('z-score', { exact: true }).waitFor();
            assert.match(await probability.textContent(), /68.27%/);
            await page.getByRole('button', { name: 'Middle 95%' }).tap();
            assert.match(await probability.textContent(), /95.00%/);
            await page
                .getByRole('slider', { name: /^Mean / })
                .first()
                .press('ArrowRight');
            await plot.getByText('x', { exact: true }).waitFor();
            assert.match(await probability.textContent(), /95.00%/);
            await page.getByRole('button', { name: 'Reset', exact: true }).first().tap();
            await page.getByRole('button', { name: '−2 and 2' }).tap();
            assert.match(await probability.textContent(), /95.45%/);
            await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            const box = await plot.locator('rect.cursor-crosshair').boundingBox();
            const y = box.y + 20;
            for (const [start, end] of [
                [0.75, 0.5],
                [0.25, 0.5],
            ]) {
                await page.mouse.move(box.x + start * box.width, y);
                await page.mouse.down();
                await page.mouse.move(box.x + end * box.width, y, { steps: 6 });
                await page.mouse.up();
                assert.match(await probability.textContent(), /47.72%/);
            }
        }
        if (id === 'height-and-probability') {
            const figure = page.getByRole('img', { name: /^Standard normal density at 61 points/ });
            await figure.waitFor();
            assert.equal(await figure.locator('circle').count(), 61);
            assert.equal(
                await figure
                    .locator('line.stroke-rule')
                    .evaluateAll(
                        (lines) => lines.filter((line) => line.getAttribute('x1') === line.getAttribute('x2')).length,
                    ),
                7,
            );
            const labels = await figure.locator('text').allTextContents();
            assert.deepEqual(
                labels.filter((text) => /^0\.\d{4}$/.test(text)),
                ['0.0044', '0.0540', '0.2420', '0.3989', '0.2420', '0.0540', '0.0044'],
            );
            const inspect = page.getByRole('slider', { name: 'Inspect standard normal heights' });
            await inspect.tap();
            await page.getByText('f(0) = 0.3989', { exact: true }).first().waitFor();
            await inspect.press('ArrowLeft');
            assert.equal(await inspect.getAttribute('aria-valuetext'), 'f(-0.1) = 0.3970');
            const plot = page.getByRole('slider', { name: 'Select x on the curve' });
            await plot.tap();
            assert.equal(await plot.getAttribute('aria-valuenow'), '0');
            await page.locator('dd').getByText('0.3989', { exact: true }).first().waitFor();
            assert.match(await page.locator('.katex-display annotation').last().textContent(), /f\(0\).*0\.3989/);
            const from = page.getByRole('slider', { name: 'From', exact: true });
            const to = page.getByRole('slider', { name: 'To', exact: true });
            const integral = page.locator('.katex annotation').filter({ hasText: String.raw`\displaystyle =\int_` });
            await from.press('ArrowLeft');
            assert.match(await integral.textContent(), /\\int_\{-1\.05\}\^\{1\}/);
            await to.press('Home');
            assert.match(await integral.textContent(), /\\int_\{-1\.05\}\^\{-1\.05\}/);
            assert.equal(await page.locator('.katex annotation').last().textContent(), String.raw`=0\%`);
        }
        if (id === 'height-at-a-point') {
            const plot = page.getByRole('slider', { name: 'Compare heights at x' });
            await plot.tap();
            assert.equal(await plot.getAttribute('aria-valuenow'), '0');
            assert.deepEqual(await page.locator('section dd').allTextContents(), ['0.3989', '0.3750']);
        }
        if (id === 'calculate-deviations') {
            const sort = page.getByRole('button', { name: /^Sort by / }).first();
            await sort.tap();
            await page.getByRole('button', { name: 'Original order' }).tap();
        }
        if (await page.locator('nav[aria-label="Steps"]').count()) {
            assert.equal(await stepPicker.inputValue(), String(seen.size));
            assert.equal(
                await stepPicker.locator('option').count(),
                await page.locator('nav[aria-label="Steps"] li').count(),
            );
        } else {
            assert.equal(await stepPicker.count(), 0);
        }
        assert.ok(!seen.has(id), `Next returned to #${id}`);
        seen.add(id);
        for (const issue of issues) failures.push(`${page.url()} — ${issue}`);
        if (!(await next.count()) || (await next.isDisabled())) break;
        await next.tap();
        await page.waitForFunction((old) => document.querySelector('h2[id]')?.id !== old, id);
    }
    if (path === '/concepts/why-t') {
        const labels = await page.locator('nav[aria-label="Steps"] button > span:nth-child(2)').allTextContents();
        assert.deepEqual(
            await stepPicker.locator('option').allTextContents(),
            labels.map((label, i) => i + 1 + '. ' + label),
        );
        await stepPicker.selectOption('0');
        await page.waitForURL((url) => url.hash === '#sample-means');
        await stepPicker.selectOption('1');
        await page.waitForURL((url) => url.hash === '#sample-size');
        await page.locator('h2#sample-size').waitFor();
        await page.reload();
        await page.locator('h2#sample-size').waitFor();
        assert.equal(await stepPicker.inputValue(), '1');
        const selected = page
            .getByRole('table', { name: /Expected rejection rates/ })
            .locator('tr[aria-current=true] th');
        assert.equal(await selected.innerText(), '20');
        await page.getByRole('button', { name: 'Miles', exact: true }).tap();
        const se = page.getByRole('figure', { name: 'Effect of estimating the standard error' });
        const equations = se.locator('output annotation').filter({ hasText: 'frac' });
        assert.match(await equations.textContent(), /\\frac\{2\.3-2\}\{0\.2\}/);
        await se.getByRole('button', { name: '50% off' }).tap();
        assert.match(await equations.first().textContent(), /\{0\.1\}\\approx 3\.00/);
        assert.match(await equations.last().textContent(), /\{0\.3\}\\approx 1\.00/);
    }
    const edit = page.getByRole('button', { name: 'Edit data', exact: true });
    if (await edit.count()) {
        await edit.tap();
        await page.waitForFunction((id) => document.querySelector('h2[id]')?.id === id, [...seen][0]);
        await page.waitForFunction(() => {
            const top = document.querySelector('h2[id]').getBoundingClientRect().top;
            return top >= document.querySelector('header').getBoundingClientRect().bottom && top < innerHeight;
        });
    }
    if (path === '/concepts/p-values') {
        await page.reload();
        await page.locator('h2#calculating-a-p-value').waitFor();
        assert.equal(await page.getByRole('img', { name: /^Two-sided t test/ }).count(), 0);
        assert.equal(await page.locator('dl').filter({ hasText: 'Sample SD' }).count(), 0);
        await page.getByRole('button', { name: 'Draw sample', exact: true }).tap();
        await page.getByRole('img', { name: /^Two-sided t test with 19 degrees/ }).waitFor();
        await page.getByRole('button', { name: 'Back', exact: true }).tap();
        await page.locator('h2#sampling-distribution').waitFor();
        await page.reload();
        await page.locator('h2#sampling-distribution').waitFor();
        assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
        await page.getByRole('button', { name: 'Draw sample', exact: true }).tap();
        const simulate = page.getByRole('button', { name: 'Simulate 10,000 samples', exact: true });
        await simulate.waitFor();
        assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
        await simulate.tap();
        await page.getByRole('button', { name: 'Simulate again' }).waitFor();
        await page.getByRole('button', { name: 'Back', exact: true }).tap();
        await page.getByRole('button', { name: 'Draw sample', exact: true }).tap();
        await page.getByRole('button', { name: 'Next', exact: true }).tap();
        await simulate.waitFor();
        assert.equal(await page.getByRole('img', { name: /Simulated sample means/ }).count(), 0);
    }
    if (path === '/concepts/confidence-intervals') {
        await page.goto(
            new URL('/concepts/sampling-distribution/sample-means?n=5&indoor=1#normal-approximation', base).href,
        );
        await page.locator('h2#normal-approximation').waitFor();
        await page.getByRole('button', { name: 'Include indoor cats', pressed: true }).waitFor();
        const sizes = page.getByRole('group', { name: 'Cats per sample presets' });
        await sizes.getByRole('button', { name: '5', exact: true, pressed: true }).waitFor();
        await sizes.getByRole('button', { name: '10', exact: true }).tap();
        await page.getByText('10,000 samples of 10', { exact: true }).waitFor();
        await page.goto(new URL(path + '?n=10&level=90&draws=200#confidence-intervals', base).href);
        await page.locator('h2#constructing-intervals').waitFor();
        await sizes.getByRole('button', { name: '10', exact: true, pressed: true }).waitFor();
        await page.getByText('Here, the 90% confidence interval is').waitFor();
        await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
        await page.locator('h2#interval-properties').waitFor();
        await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
        await page.getByText('200 samples of size 10').waitFor();
    }
    if (path === '/concepts/correlation') {
        for (const [link, anchor] of [
            ['two-numbers', 'pearsons-r'],
            ['from-covariance-to-r', 'pearsons-r'],
            ['zero-correlation', 'pearsons-r'],
            ['two-categories', 'phi'],
        ]) {
            await page.goto(new URL(path + '#' + link, base).href);
            await page.waitForURL((url) => url.hash === '#' + anchor);
            await page.locator('h2#' + anchor).waitFor();
            assert.equal(new URL(page.url()).hash, '#' + anchor);
        }
    }
    if (path === '/concepts/sampling-distribution/sample-means') {
        for (const [link, anchor] of [
            ['step-1', 'identify-population'],
            ['step-2', 'drawing-a-sample'],
            ['step-3', 'sampling-distribution'],
            ['many-samples', 'many-samples'],
            ['standard-error', 'standard-error'],
        ]) {
            await page.goto(new URL(path + '#' + link, base).href);
            await page.locator('h2#' + anchor).waitFor();
            assert.equal(new URL(page.url()).hash, '#' + anchor);
        }
    }
    return seen.size;
}

async function run(engine) {
    const browser = await engine.launch();
    let failed = false;
    try {
        for (const [width, height] of [
            [320, 568],
            [400, 814],
            [844, 390],
            [768, 1024],
        ]) {
            const label = `${engine.name()} ${width}×${height}`;
            const page = await browser.newPage({
                viewport: { width, height },
                isMobile: true,
                hasTouch: true,
                reducedMotion: 'reduce',
                colorScheme: engine === webkit ? 'light' : 'dark',
            });
            await page.route('**/production-copy*', (route) => route.fulfill({ json: { production: null } }));
            page.setDefaultTimeout(8000);
            const failures = [];
            page.on('pageerror', (error) => failures.push(`${label} ${page.url()} ${error.message}`));
            let count = 0;
            for (const path of paths.filter((path) => !process.env.LESSON_PATH || path === process.env.LESSON_PATH)) {
                try {
                    count += await checkPage(page, path, failures);
                } catch (error) {
                    failures.push(`${page.url()} ${error.message}`);
                }
            }
            console.log(`${label}: ${count} pages and steps, ${failures.length} issues`);
            if (failures.length) failed = true;
            for (const message of failures) console.error(message);
            await page.close();
        }
        return failed;
    } finally {
        await browser.close();
    }
}

const failed = await Promise.all([chromium, webkit].map(run));
if (failed.some(Boolean)) process.exitCode = 1;
