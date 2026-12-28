// Use the walkthrough's CMS keys here. Page numbers and labels come from the
// current editor order, which can differ from the numeric suffix of a key.
type Location = { steps: string[]; applet: string; names: string[] };

function group(pages: string, applet: string, names: string): Location {
    return {
        steps: pages.split(' ').map((page) => (/^\d+$/.test(page) ? 'step-' + page : page)),
        applet,
        names: names.split(' '),
    };
}

const discrete = [
    group('1', 'Probability mass', 'discrete-pmf'),
    group('1', 'Cumulative probability', 'discrete-cdf discrete-tail'),
    group('1', 'Probability graphs', 'discrete-drag discrete-simulation'),
    group('1', 'Formula', 'discrete-formula-title binomial-formula poisson-formula geometric-formula'),
    group(
        '1',
        'Distribution parameters',
        'binomial-definition binomial-parameters poisson-definition poisson-parameters geometric-definition geometric-count',
    ),
];
const continuous = [
    group('1', 'Cumulative probability', 'continuous-cdf continuous-drag continuous-tail'),
    group('1', 'Probability density', 'continuous-density-heading continuous-simulation'),
    group(
        '1',
        'Distribution parameters',
        'beta-* gamma-* chi-square-* weibull-* cauchy-definition cauchy-parameters cauchy-standard cauchy-tails',
    ),
    group('1', 'Sample averages', 'cauchy-mean* cauchy-compare cauchy-averages'),
];

const locations: Record<string, Location[]> = {
    'sampling-distribution/sample-means': [
        group(
            '1 step-many-samples 3 step-normal-approximation step-standard-error step-quantifying-uncertainty',
            'Population graph',
            'cat-population',
        ),
        group('1 step-many-samples 3 step-normal-approximation step-standard-error', 'Population graph', 'cat-draw'),
        group(
            'step-many-samples 3 step-normal-approximation step-standard-error',
            'Population graph',
            'cat-population-distribution',
        ),
        group('2', 'Sample distances', 'cat-sample-* cat-more-distances'),
        group('2', 'Draw history', 'cat-draw-history cat-sampling-error'),
        group(
            'step-many-samples 3 step-normal-approximation',
            'Sampling histogram and summary',
            'cat-reference-mean cat-average-mean cat-average-error cat-sd-mean',
        ),
        group(
            'step-many-samples 3',
            'Sampling histogram and summary',
            'cat-reference-statistic cat-median-of-medians cat-maximum-of-maxima cat-average-statistic cat-statistic-difference cat-statistic-spread',
        ),
        group('step-normal-approximation', 'Normal approximation', 'cat-constant'),
        group('step-quantifying-uncertainty', 'Observed and normal coverage', 'cat-coverage-difference'),
        group('step-quantifying-uncertainty', 'Estimated sampling distribution', 'cat-zero-spread'),
        group('step-quantifying-uncertainty', 'Estimated proportions', 'cat-zero-ranges cat-estimated-proportions'),
    ],
    'confidence-intervals/mean': [
        group('1 3', 'Population graph', 'cat-population'),
        group('1', 'Population graph', 'cat-draw'),
        group('2', 'Interval simulation', 'interval-coverage-select'),
        group('3', 'Confidence interval bounds', 'interval-lower-bound interval-upper-bound'),
        group('3', 'Estimated sampling distribution', 'interval-zero-spread'),
    ],
    'p-values/null-hypothesis': [
        group('1 2 3', 'Population graph', 'cat-population'),
        group('1', 'Population graph', 'cat-draw'),
        group('2', 'Simulated extremes', 'no-extreme-draws'),
        group('3', 'Test statistic', 'undefined-t'),
        group('3', 'Tails of the t-distribution', 'offscale-tails interpret-p'),
        group('3', 'Test decision', 'test-decision'),
    ],
    'law-of-large-numbers/overview': [
        group('1', 'Coin flips', 'lln-coin'),
        group('1', '20-sided die', 'lln-die'),
        group('1', 'Heights', 'lln-height'),
        group('1', 'Incomes', 'lln-income'),
    ],
    'central-limit-theorem/sample-means': [group('1', 'Population graph', 'clt-draw')],
    'standard-deviation/spread': [
        group(
            '1',
            'Data generator',
            'heading-pick-* heading-how-many heading-draw-a-distribution hint-draw-a-distribution heading-your-data',
        ),
        group('3', 'Deviations', 'heading-deviation* hint-deviations heading-every-deviation'),
        group(
            '4',
            'Squared deviations',
            'heading-squared-* hint-squared-deviations heading-sum-of-squares heading-dataset-*',
        ),
        group('5', 'Standard deviation', 'heading-sd-band heading-full-calculation'),
    ],
    'covariance/paired-data': [
        group(
            '1',
            'Paired data generator',
            'heading-pick-a-subject heading-two-measures heading-how-many heading-draw-a-relationship hint-draw-a-relationship heading-your-data',
        ),
        group('2', 'Means and centroid', 'heading-both-means hint-both-means heading-point heading-centroid'),
        group(
            '3',
            'Deviations from both means',
            'heading-deviations-from-both-means hint-deviations-from-both-means heading-point-2 covariance-point-*',
        ),
        group(
            '4',
            'Products of deviations',
            'heading-products-* hint-products-* heading-product-for-point heading-dataset-*',
        ),
        group('5', 'Covariance calculation', 'heading-full-calculation'),
        group('6', 'Correlation calculation', 'heading-full-calculation-2'),
        group('7', 'Variance calculation', 'heading-full-calculation-3'),
    ],
    'correlation/pearson': [
        group('1', 'Correlation scatterplot', 'undefined-correlation hint-correlation-drag'),
        group('3', 'Rank plot', 'hint-drag-ranks'),
    ],
    'degrees-of-freedom/free-values': [
        group(
            '1',
            'Locked point',
            'heading-explore-degrees-of-freedom heading-locked-point heading-point-forced-by-the-mean heading-deviation-of-point',
        ),
        group('1 sample-mean 3', 'Fixed and free means', 'freedom-mean-* freedom-click-the-lock-*'),
        group('sample-mean', 'Fixed mean calculation', 'heading-value-of-point-at-the-fixed-mean'),
        group('3', 'Deviations', 'freedom-drag-*'),
        group('variance-bias', 'Sample variance example', 'variance-example-*'),
        group('variance-bias', 'Variance simulation', 'variance-experiment-*'),
        group(
            '2',
            'Fixed and free regression lines',
            'heading-explore-degrees-of-freedom-2 freedom-line-* freedom-click-either-*',
        ),
    ],
    'normal-distribution/bell-curve': [
        group('1', 'Normal curve', 'bell-*'),
        group('1', 'Cumulative probability', 'normal-cdf*'),
    ],
    'normal-curve/formula': [
        group('1', 'Normal curve', 'normal-reference'),
        group('2', 'Height at a point', 'normal-practice normal-height-hint'),
        group('2', 'Interval probability', 'normal-probabilities normal-interval-hint'),
        group('6', 'Complete formula', 'normal-complete'),
    ],
    'student-t/overview': [
        group('1', 'Normal and t curves', 'drag-range between critical-values'),
        group('1', 'Cumulative probability', 'student-cdf*'),
    ],
    'why-t/cat-whiskers': [group('1', 'Test statistics', 'score-key'), group('2', 'Interval coverage', 'interval-key')],
    'why-t/sampling-error': [
        group('clinical-trial', 'Trial results', 'trial-*'),
        group('1', 'Variance estimates', 't-variance-error'),
        group('3', 'Simulated test statistics', 't-simulated-scores'),
        group('4', 'Tail probabilities', 't-tail-key'),
        group('5', 'Confidence intervals', 't-intervals-key'),
    ],
    'normal-distributions-in-nature/genetics': [group('6', 'Genetic and environmental effects', 'genetics-*')],
    'normal-distributions-in-nature/measurement': [
        group('6', 'Measurement errors', 'measurement-source-error measurement-combined-spread'),
        group('7', 'Average sighting', 'measurement-here-*'),
    ],
    'sampling-distributions/averages': [
        group('4', 'Sample sum', 'averages-this-sample'),
        group('7', 'Standard error', 'averages-the-population-*'),
    ],
    'linear-regression/heights': [
        group('5', 'Two predictors', 'regression-the-least-* regression-with-weight-*'),
        group('5 6', 'Regression slices', 'regression-slices'),
        group('8', 'Standard error', 'regression-the-approximation-*'),
    ],
    'interaction-effects/blood-pressure': [
        group('2', 'Blood pressure data', 'reproduce-blood-pressure interaction-the-residual-*'),
        group('6', 'Changes by age', 'interaction-at-age-*'),
    ],
    'odds-ratio-collapsibility/trial': [
        group('1', 'Group odds', 'collapsibility-the-odds-*'),
        group('5', 'Averaged probabilities', 'collapsibility-the-conditional-*'),
        group('2 3 4 5 6 7', 'Simulation status', 'collapsibility-loading-*'),
        group('2 3', 'Edited data', 'collapsibility-the-numbers-*'),
    ],
    'marginalization/treatment-study': [
        group('1', 'Study data', 'marginalization-is'),
        group('2', 'Joint distribution', 'marginalization-summing-* marginalization-the-same-*'),
        group('3 4 5 6 7 8', 'Model fit', 'marginalization-the-model-*'),
        group('3', 'Model fit', 'marginalization-the-estimates-*'),
        group('4', 'Treatment comparison', 'marginalization-has-* marginalization-treatment-* marginalization-risk-*'),
        group('6', 'Odds ratios', 'marginalization-with-* marginalization-click-*'),
        group('7', 'Population weights', 'marginalization-is-years-*'),
    ],
    'logit/log-odds': [group('6', 'Slope calculation', 'logit-*'), group('10', 'O-ring data', 'reproduce-o-ring-data')],
    'bayes-rule/librarian-or-farmer': [
        group('5', 'Counts', 'bayes-each-*'),
        group('4 7', 'Matching people', 'bayes-the-people-*'),
    ],
};
for (const kind of ['binomial', 'poisson', 'geometric']) locations[kind + '-distribution/overview'] = discrete;
for (const kind of ['beta', 'gamma', 'chi-square', 'weibull', 'cauchy'])
    locations[kind + '-distribution/overview'] = continuous;

export function appletLocation(path: string, key: string) {
    const name = key.slice('inline-'.length);
    return locations[path]?.find(({ names }) =>
        names.some((pattern) => (pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern)),
    );
}
