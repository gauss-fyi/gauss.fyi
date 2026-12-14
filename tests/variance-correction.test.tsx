import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import { Prose } from '../resources/js/components/concept/Prose';
import { correctionSlots } from '../resources/js/components/concept/VarianceCorrection';
import { varianceExamples } from '../resources/js/lib/freedom';

function VarianceCorrection(props: Parameters<typeof correctionSlots>[0]) {
    const text = [
        '{{twoSamplesTable}}',
        'The difference between these two numbers is {{difference}}:',
        '#### Sample 2',
        '{{sample2Calculation}}',
        '#### Sample 5',
        '{{sample5Calculation}}',
        'Take the first observation in Sample 5, {{firstObservation}}.',
        '{{sample5Deviation}}',
        'The {{samplingDistribution}}.',
    ].join('\n\n');
    return <Prose text={text} slots={correctionSlots(props)} />;
}

test('the proof displays the sampling distribution without linking a hidden lesson', () => {
    const html = renderToStaticMarkup(<VarianceCorrection populationMean={5} samples={varianceExamples(5, 1)} />);
    expect(html).not.toContain('<details');
    expect(html).toContain('sampling distribution of the mean');
    expect(html).not.toContain('/concepts/sampling-distributions/');
});

test('the proof links to the sampling lesson when it is visible', () => {
    const html = renderToStaticMarkup(
        <VarianceCorrection populationMean={5} samples={varianceExamples(5, 1)} showSamplingLink />,
    );
    expect(html).toContain('href="/concepts/sampling-distributions/averages#add-sample-means"');
});

test.each([0, 0.5, 1, 1.5, 2])('the worked examples match the table with error size %s', (size) => {
    const populationMean = 8;
    const samples = varianceExamples(populationMean, size);
    const html = renderToStaticMarkup(<VarianceCorrection populationMean={populationMean} samples={samples} />);
    expect(html).not.toContain('katex-error');
    expect(html).not.toMatch(/NaN|undefined/);
    expect(html).toContain(`The difference between these two numbers is ${samples[1].reduction}:`);

    const fifth = samples[4];
    expect(html).toContain(`Take the first observation in Sample 5, ${fifth.observations[0]}.`);
    expect(html).toContain(`&amp;= (-1) + (${fifth.error})`);

    for (const index of [1, 4]) {
        const { sampleMean, error, reduction, observations } = samples[index];
        expect(html.split('</table>')[0]).toContain(observations.join(', '));
        const example = html.split('<h4')[index === 1 ? 1 : 2].split('</annotation>')[0];
        expect(example).toContain('Sample ' + (index + 1));
        expect(example).toContain('5 \\times (' + sampleMean + ' - ' + populationMean + ')^2');
        expect(example).toContain('5 \\times (' + error + ')^2');
        expect(example).toContain('= ' + reduction + '\\end{aligned}');
    }
});
