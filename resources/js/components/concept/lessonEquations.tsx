import { Tex } from '@/components/math/Tex';
import { Derivation } from '@/components/math/Derivation';
import type { ReactNode } from 'react';

// These standalone equations are shared by the reader and both editor previews.
const equations: Record<string, ReactNode> = {
    sumOfSquares: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\text{SS} = \sum_{i=1}^{n} (x_i - \bar{x})^2`}
        </Tex>
    ),
    variance: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} \text{Variance} &= \frac{\text{SS}}{n} \\[6pt] &= \frac{1}{n} \sum_{i=1}^{n} (x_i - \bar{x})^2 \end{aligned}`}
        </Tex>
    ),
    standardDeviation: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} \text{SD} &= \sqrt{\text{Variance}} \\[6pt] &= \sqrt{\frac{1}{n} \sum_{i=1}^{n} (x_i - \bar{x})^2} \end{aligned}`}
        </Tex>
    ),
    product: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`(x_i - \bar{x})(y_i - \bar{y})`}
        </Tex>
    ),
    covariance: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\text{Cov}(x, y) = \frac{1}{n} \sum_{i=1}^{n} (x_i - \bar{x})(y_i - \bar{y})`}
        </Tex>
    ),
    correlation: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`r = \frac{\text{Cov}(x, y)}{\text{SD}_x \, \text{SD}_y}`}
        </Tex>
    ),
    selfCovariance: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} \text{Cov}(x, x) &= \frac{1}{n} \sum_{i=1}^{n} (x_i - \bar{x})(x_i - \bar{x}) \\[6pt] &= \frac{1}{n} \sum_{i=1}^{n} (x_i - \bar{x})^2 \\[6pt] &= \text{Variance}(x) \end{aligned}`}
        </Tex>
    ),
    missingNumber: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`x = [1, 2, ?], \quad \bar{x} = 2`}
        </Tex>
    ),
    solveForThird: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} \frac{1 + 2 + x_3}{3} &= 2 \\[6pt] 1 + 2 + x_3 &= 6 \\[6pt] x_3 &= 3 \end{aligned}`}
        </Tex>
    ),
    solveForSecond: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} x &= [1, ?, 3], \quad \bar{x} = 2 \\[6pt] x_2 &= 6 - 1 - 3 = 2 \end{aligned}`}
        </Tex>
    ),
    solveForMean: (
        <Tex display className="overflow-x-auto text-ink">
            {String.raw`\begin{aligned} x &= [1, 2, 3], \quad \bar{x} = {?} \\[6pt] \bar{x} &= \frac{1 + 2 + 3}{3} = 2 \end{aligned}`}
        </Tex>
    ),
    standardError: <Tex display>{String.raw`\widehat{\mathrm{SE}}(\bar{x}) = \frac{s}{\sqrt{n}}`}</Tex>,
    decreaseInSS: <Derivation lines={[String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`]} />,
    deviationIdentity: (
        <Derivation
            lines={[
                String.raw`x_i - \mu &= x_i - \bar{x} + \bar{x} - \mu`,
                String.raw`&= (x_i - \bar{x}) + (\bar{x} - \mu)`,
            ]}
        />
    ),
    residualAndError: (
        <Derivation
            lines={[String.raw`r_i &= x_i - \bar{x}`, String.raw`e &= \bar{x} - \mu`, String.raw`x_i - \mu &= r_i + e`]}
        />
    ),
    squareBothSides: (
        <Derivation
            lines={[
                String.raw`(x_i-\mu)^2 &= (r_i+e)^2`,
                String.raw`&= (r_i+e)(r_i+e)`,
                String.raw`&= r_i(r_i+e) + e(r_i+e)`,
                String.raw`&= r_i r_i + r_i e + e r_i + e e`,
                String.raw`&= r_i^2 + r_i e + r_i e + e^2`,
                String.raw`&= r_i^2 + 2r_i e + e^2`,
            ]}
        />
    ),
    sumTerms: (
        <Derivation
            lines={[
                String.raw`\sum (x_i-\mu)^2 &= \sum (r_i^2 + 2r_i e + e^2)`,
                String.raw`&= \sum r_i^2 + \sum 2r_i e + \sum e^2`,
            ]}
        />
    ),
    firstTerm: <Derivation lines={[String.raw`\sum r_i^2 &= \sum (x_i-\bar{x})^2`]} />,
    secondTerm: (
        <Derivation
            lines={[
                String.raw`\sum 2r_i e &= 2er_1 + 2er_2 + \cdots + 2er_n`,
                String.raw`&= 2e(r_1 + r_2 + \cdots + r_n)`,
                String.raw`&= 2e\sum r_i`,
            ]}
        />
    ),
    sumOfResiduals: (
        <Derivation
            lines={[
                String.raw`\sum r_i &= -1 - 0.5 + 0 + 0.5 + 1`,
                String.raw`&= 0`,
                String.raw`2e\sum r_i &= 2e \times 0`,
                String.raw`&= 0`,
            ]}
        />
    ),
    thirdTerm: (
        <Derivation
            lines={[
                String.raw`\sum e^2 &= \underbrace{e^2 + e^2 + \cdots + e^2}_{n\text{ terms}}`,
                String.raw`&= ne^2`,
                String.raw`&= n(\bar{x}-\mu)^2`,
            ]}
        />
    ),
    combineTerms: (
        <Derivation
            lines={[
                String.raw`\sum(x_i-\mu)^2 &= \sum r_i^2 + 0 + ne^2`,
                String.raw`\sum(x_i-\mu)^2 - \sum r_i^2 &= \sum r_i^2 - \sum r_i^2 + ne^2`,
                String.raw`&= 0 + ne^2`,
                String.raw`&= ne^2`,
                String.raw`\text{Decrease in SS} &= n(\bar{x}-\mu)^2`,
            ]}
        />
    ),
    meanSquaredError: (
        <Derivation
            lines={[
                String.raw`\text{Average of }e^2 &= \text{Average of }(\bar{X}-\mu)^2`,
                String.raw`&= \operatorname{Var}(\bar X)`,
            ]}
        />
    ),
    varianceOfSum: (
        <Derivation
            lines={[
                String.raw`\operatorname{Var}(X_1+\cdots+X_n) &= \operatorname{Var}(X_1)+\cdots+\operatorname{Var}(X_n)`,
                String.raw`&= \sigma^2 + \cdots + \sigma^2`,
                String.raw`&= n\sigma^2`,
            ]}
        />
    ),
    squaredDifference: (
        <Derivation
            lines={[
                String.raw`\left(\frac{d}{n}\right)^2 &= \frac{d}{n}\times\frac{d}{n}`,
                String.raw`&= \frac{d\times d}{n\times n}`,
                String.raw`&= \frac{d^2}{n^2}`,
            ]}
        />
    ),
    varianceOfMean: (
        <Derivation
            lines={[
                String.raw`\bar X &= \frac{X_1 + \cdots + X_n}{n}`,
                String.raw`\operatorname{Var}(\bar X) &= \operatorname{Var}\left(\frac{X_1+\cdots+X_n}{n}\right)`,
                String.raw`&= \frac{\operatorname{Var}(X_1+\cdots+X_n)}{n^2}`,
                String.raw`&= \frac{n\sigma^2}{n^2}`,
                String.raw`&= \frac{n\sigma^2}{n \times n}`,
                String.raw`&= \frac{\sigma^2}{n}`,
            ]}
        />
    ),
    averageDecrease: (
        <Derivation
            lines={[
                String.raw`\text{Average decrease} &= n \times \text{average of }e^2`,
                String.raw`&= n \times \frac{\sigma^2}{n}`,
                String.raw`&= \frac{n}{n} \times \sigma^2`,
                String.raw`&= 1 \times \sigma^2`,
                String.raw`&= \sigma^2`,
            ]}
        />
    ),
    averageSS: (
        <Derivation
            lines={[
                String.raw`\text{Average SS around }\bar{x} &= n\sigma^2 - \sigma^2`,
                String.raw`&= n \times \sigma^2 - 1 \times \sigma^2`,
                String.raw`&= (n-1)\times\sigma^2`,
            ]}
        />
    ),
    unbiasedVariance: (
        <Derivation
            lines={[
                String.raw`\text{Average of }s^2 &= \frac{\text{Average SS around }\bar{x}}{n-1}`,
                String.raw`&= \frac{(n-1)\sigma^2}{n-1}`,
                String.raw`&= \frac{n-1}{n-1}\times\sigma^2`,
                String.raw`&= 1\times\sigma^2`,
                String.raw`&= \sigma^2`,
            ]}
        />
    ),
};
export function lessonEquation(name: string) {
    return Object.hasOwn(equations, name) ? equations[name] : null;
}
