import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import { CorrectionSteps, VarianceCorrection } from '../resources/js/components/concept/VarianceCorrection';
import { varianceExamples } from '../resources/js/lib/freedom';

test('the algebra is optional and starts collapsed', () => {
    const html = renderToStaticMarkup(<VarianceCorrection populationMean={5} samples={varianceExamples(5, 1)} />);
    expect(html).toContain('<details><summary');
    expect(html).not.toContain('<h4');
});

test.each([0, 0.5, 1, 1.5, 2])('the worked examples match the table with error size %s', (size) => {
    const populationMean = 8;
    const samples = varianceExamples(populationMean, size);
    const html = renderToStaticMarkup(<CorrectionSteps populationMean={populationMean} samples={samples} />);
    expect(html).not.toContain('katex-error');
    expect(html).not.toMatch(/NaN|undefined/);

    for (const index of [1, 4]) {
        const { sampleMean, error, reduction, observations } = samples[index];
        expect(html.split('</table>')[0]).toContain(observations.join(', '));
        const example = html.split('<h5')[index === 1 ? 1 : 2].split('</annotation>')[0];
        expect(example).toContain('Sample ' + (index + 1));
        expect(example).toContain('5 \\times (' + sampleMean + ' - ' + populationMean + ')^2');
        expect(example).toContain('5 \\times (' + error + ')^2');
        expect(example).toContain('= ' + reduction + '\\end{aligned}');
    }
});
