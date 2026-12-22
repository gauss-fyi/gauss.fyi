use laravel::db::{self, Json, Transaction};

// Only replace the versions reviewed for this release. Leave subsequent CMS edits and drafts alone.
pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (concept, page, key, previous, label, title, body) in [
        (
            "confidence-intervals",
            "mean",
            "step-1",
            "122df988d03a6695d16bebd652cffcfc",
            "Sampling distribution",
            "Using the sampling distribution to construct a confidence interval",
            concat!(
                r##"When we take a random sample from a population, we draw one mean from its sampling distribution. The sampling distribution contains all the sample means of all possible samples of a specific size.  When the sampling distribution is approximately normal, we can use the normal curve to quantify how uncertain we are about a sample mean. [Learn more about sampling distributions here](/concepts/sampling-distribution/sample-means).

In our explainer on sampling distributions, we used the example of a village of cats, where we want to estimate how far the average cat travels each day. In [The Secret Life of the Cat](https://www.birmingham.ac.uk/news-archive/2013/the-secret-life-of-the-cat), researchers fitted 50 cats in an English village with GPS collars. All cats in our simulated village roam outside. Some don’t go far, while others routinely take long journeys.

Below, we draw {{drawCount}} samples of size {{sampleSize}} from our simulated population and plot the sample means using a histogram. This is an approximation of the population's sampling distribution. The bar above the histogram shows the middle 95% of our simulated sample means.

{{population}}

{{samples}}

### Finding the middle 95% of the simulated sample means

To find the middle 95% of the sampling distribution, we sort the {{drawCount}} sample means from smallest to largest. We set aside the lowest {{tail95}} and the highest {{tail95}} means. The remaining sample means account for the middle 95% of the sample means.

The middle 95% of our sample means fall between **{{lower95}}** and **{{upper95}}**.

This range tells us where we’d expect the middle 95% of sample means to fall if we knew the population distribution."##,
                " \n",
                r##"
Try changing the sample size above. You will see that the range widens when you make the sample size smaller and narrows when you make it larger. Larger sample sizes yield narrower confidence intervals.

### The standard deviation of the sampling distribution

Look what happens if we divide the width of this range by 4:

{{width}} ÷ 4 ≈ **{{quarterWidth}}**

The standard deviation of the sampling distribution in our simulation is **{{sd}}**.

This is not a coincidence. The middle 95% of the [normal distribution](/concepts/normal-distribution) spans about four standard deviations, two on each side of the mean. When the sampling distribution is approximately normal, dividing the width of the interval by 4 gives us a close estimate of the standard deviation.

The standard deviation of the sampling distribution has a special name, the [standard error](/concepts/sampling-distribution/sample-means#standard-error).

On the [next page](/concepts/confidence-intervals#interval-properties), we’ll see how often confidence intervals contain the population mean."##,
            ),
        ),
        (
            "confidence-intervals",
            "mean",
            "step-2",
            "3b902c7cd5fe8057b0fee4f1d169bf4d",
            "Simulating intervals",
            "How confidence intervals work",
            concat!(
                r##"On the [last page](/concepts/confidence-intervals#sampling-distribution), we used simulation to illustrate how the sample means of the sampling distribution approximate a normal distribution. We showed that:

* We can quantify the uncertainty of the sampling process by describing bounded intervals within the sampling distribution."##,
                " \n",
                r##"* The standard deviation of the sampling distribution, or the **standard error**, can be used to calculate the boundaries of such an interval.

Below, we will use simulation to demonstrate how confidence intervals work.

Confidence intervals are typically reported by providing six pieces of information:

1. The sample size, $n$
2. The sample mean, $\bar{x}$
3. The standard error, $SE$
4. The lower bound of the interval, $LB$
5. The upper bound of the interval, $UB$
6. The confidence level of the interval, e.g., 95%

These components allow us to make the following claim: If we drew repeated samples of size $n$ and constructed confidence intervals around them, 95% would contain the true population value.

Note that confidence intervals **describe a process**. In reality, we do not know the population mean and we collect only one sample. From that, we calculate a sample mean and standard deviation, which we use to calculate a standard error. Using the t-distribution, we then find the lower and upper boundaries corresponding to our chosen confidence level. We then report a **single instantiation of this statistical process**.

Below, we simulate this admittedly strange process. We draw 10,000 independent samples of size $n$ from a [normally distributed population](/concepts/normal-distribution). We construct 95% confidence intervals using the 2.5th and 97.5th percentiles of the [$t$-distribution](/concepts/t-distribution) with $n-1$ degrees of freedom, where $n$ is the sample size. We tally up how many intervals contain the true population value $\mu$ and how many exclude it. Intervals that exclude the population mean are marked in red.

Click "Run Simulation" to start the simulation.

{{normalCoverage}}

You can run this experiment repeatedly and the intervals will continually include the population mean $\mu$ about 95% of the time and exclude it about 5% of the time.

### When this process fails

When the distribution of values in a population is not normal, and [especially when it is heavily skewed right](/concepts/when-the-clt-fails#skewed-populations), coverage can fall below 95%.

On the [next page](/concepts/confidence-intervals#constructing-intervals), we’ll use a single sample to go over the steps required to construct a confidence interval."##,
            ),
        ),
        (
            "confidence-intervals",
            "mean",
            "step-3",
            "718c46acaf6635321010e6915ab37cf8",
            "Constructing intervals",
            "Using the standard error of a sample to construct confidence intervals",
            concat!(
                r##"On the [last page](/concepts/confidence-intervals#interval-properties), we simulated the process of constructing confidence intervals to show how the process works and that in fact about 95% of simulated intervals contained the true population mean.

Below, we walk through how to construct these intervals by hand.

### Take a sample to estimate the population mean and standard deviation

If we take a random sample from a population, we can estimate the population mean and standard deviation using the sample. Click "Draw Sample" below to draw a sample of size {{sampleSize}} from our population. We will use this sample size to calculate [degrees of freedom](/concepts/degrees-of-freedom/free-values) for the t-distribution throughout this page.

{{sample}}

{{statistics}}

### Estimate the standard deviation of the sampling distribution, or standard error

If we want to create a confidence interval, we need the standard deviation of the **sampling distribution** of the mean. We can estimate the standard error by dividing our sample SD by the square root of the sample size.

{{standardError}}

:::details Why do we divide the SD by the square root of the sample size?

Because we sample the cats independently, the variance of the sum of their distances is the sum of their variances. Each distance has variance $\sigma^2$, so the sum has variance $n\sigma^2$.

$$\mathrm{Var}\left(\sum_{i=1}^{n} X_i\right)=\sum_{i=1}^{n}\mathrm{Var}(X_i)=n\sigma^2$$

To calculate the mean of a sample, we divide the sum of the distances travelled by $n$. Dividing a quantity by $n$ shrinks its spread by a factor of $n$, but variance is measured in squared units, so the variance shrinks by a factor of $n^2$.

$$\mathrm{Var}(\bar X)=\mathrm{Var}\left(\frac{1}{n}\sum_{i=1}^{n} X_i\right)=\frac{1}{n^2}\,\mathrm{Var}\left(\sum_{i=1}^{n} X_i\right)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}{n}$$

The standard error is the square root of the variance.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt{n}}$$

:::

### Student’s t-distribution

Because we estimated the population standard deviation from our sample, we use [Student’s $t$-distribution](/concepts/t-distribution) with $n-1$ degrees of freedom to account for that extra uncertainty.

The values on the horizontal axis are $t$-scores. They tell us how many estimated standard errors the sample mean is above or below the population mean.

{{studentReference}}

With {{df}} degrees of freedom, **{{withinTwo}}** of the area under the curve falls between $-2$ and $2$.

By convention, people tend to report confidence intervals with round numbers, most commonly 95%. This requires calculating the lower and upper boundary using the t-distribution.

### Use the standard error to find the lower and upper boundaries

With {{df}} degrees of freedom, the critical value $t^*$ for a {{level}}% confidence interval is **{{criticalValue}}**. We identify interval boundaries $\pm${{criticalValue}} estimated standard errors on either side of our sample mean, {{sampleMean}}.

{{estimatedCurve}}

{{confidenceLevel}}

{{calculation}}

Here, the {{level}}% confidence interval is ({{lowerBound}}, {{upperBound}}).

:::details What happens when a sample is not random?

Confidence intervals quantify uncertainty from sampling error, but they tell us nothing about bias.

In our simulation, every cat has an equal probability of selection on each draw. If some members of a population have a higher probability of being selected than others, the sample mean can be biased. For example, if we’re more likely to spot cats that travel farther, we may overestimate how far the average cat travels. Large sample sizes do not fix this issue. They just provide narrower intervals around a biased mean.

:::

### Interpretation

Confidence intervals are often misinterpreted. We don’t mean that there’s a {{level}}% chance that the population mean falls between {{lowerBound}} and {{upperBound}}. The population mean is fixed and we do not know what it is."##,
                " \n",
                r##"
Confidence intervals instead tell us about a process: if we repeatedly drew random samples of size {{sampleSize}} from the population and constructed a confidence interval the same way each time, we’d expect about {{level}}% of those intervals to contain the population mean.

As we saw on the [last page](/concepts/confidence-intervals#interval-properties), the actual coverage depends on the population and the sample size.

If you think this is a strange way to describe evidence, it is."##,
            ),
        ),
        (
            "normal-distributions-in-nature",
            "genetics",
            "step-7",
            "10357d5d785f6324ba6f911e420741ee",
            "Genes in the real world",
            "How well does our simulation reflect human genetics?",
            r##"The 12,111 variants found in the 2022 study account for about 40% of the variation in height among people of European ancestry [@yengo2022]. Twin studies put the genetic share higher, between 68% and 84% for women across eight countries [@silventoinen2003]. This model assumes an 80% genetic share spread evenly across its variants. Our simulation gives every variant the same effect on height. Within each variant, each copy has the same 50% chance of being the tall-linked or short-linked allele. Real variants differ in both effect size and how common the tall-linked allele is.

Living conditions also affect the average population height. For example, women in South Korea became on average about 20.2 cm taller over a century's time. Height changed little in some other countries [@ncdrisc2016].

This model covers one sex. In the above twin study, women averaged 163 cm in Italy and 171 cm in the Netherlands. Men averaged 177 cm and 184 cm [@silventoinen2003]. A population of men and women together is in fact a blend of two overlapping normal curves. Here the mean is {{meanHeight}} cm, as for women in Italy. The standard deviation of {{sdHeight}} cm comes from a study of twin cohorts [@jelenkovic2016]. It differs by population.

{{heightByRegion}}"##,
        ),
        (
            "why-t-draft",
            "sampling-error",
            "step-2",
            "c0146f2c407e888bb851573ace5a161c",
            "Quantifying the problem",
            "Quantifying the uncertainty caused by estimating the standard deviation with a sample",
            r##"On the last page, we used simulation to show that relying on the normal distribution to calculate p-values caused us to reject the null hypothesis too frequently, especially when sample sizes were smaller. Using the t-distribution to calculate p-values did not cause this problem.

In our example, **calculating a p-value requires estimating the standard error.** We do not actually know the population standard deviation, so we estimate it using the standard deviation from the sample. When calculating the sample variance, we divide the sum of squared deviations from the sample mean by $n-1$ to avoid underestimating the population variance on average. This is a **bias correction**. [See our explainer on degrees of freedom to understand why.](/concepts/degrees-of-freedom/free-values)

Using $n-1$ in the denominator makes $s^2$ an unbiased estimate of $\sigma^2$, but we will still systematically underestimate $s$. This is because our estimate of the standard error is subject to **sampling error**. Sometimes we overestimate the standard error and sometimes we underestimate it due to the vagaries of sampling. You might intuitively expect these errors to cancel each other out, but they do not.

Recall that we divide the difference between the sample mean and the hypothesized mean by the estimated standard error to calculate our test statistic.

$$t=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}$$

Suppose we underestimate the standard error by 50%. We divide by $0.5$ times the true standard error, so our test statistic doubles in magnitude. If we overestimate it by 50%, we divide by $1.5$ times the true standard error, so our test statistic decreases in magnitude by only a third. Move the standard error up and down to see how much the test statistic shrinks or grows.

{{seEstimate}}

**Underestimating the standard error has a *larger* effect on the magnitude of our test statistic than overestimating it by the same percentage.**

The figure holds the sample mean fixed. Across repeated samples, both the sample mean and the estimated standard error vary. A small denominator can produce large test statistics with relatively small differences between the sample mean and the hypothesized mean. When we account for how often each estimate of the standard error occurs, we get more **extreme test statistics** than the standard normal distribution predicts.

The practical consequence is that if we use the normal distribution to determine the cutoffs for rejecting the null hypothesis, we will reject a true null hypothesis too often.

### Quantifying the impact of sampling uncertainty

This problem is more pronounced with smaller samples because our estimate of the population standard deviation varies more from sample to sample. We’re more likely to substantially underestimate the standard error and obtain an unusually large test statistic in either direction.

The table shows the **expected rejection rates** for the two sets of cutoffs. The last column shows how much the rejection rate with the normal cutoffs exceeds our 5% target, in percentage points (pp).

{{rates}}

### The test statistic has its own sampling distribution.

When we calculate a test statistic, we subtract the mean specified in the null hypothesis from our sample mean: $\bar{x} - \mu$. We then divide by our estimated standard error, giving us:

$$t = \frac{\bar{x} - \mu}{\widehat{\mathrm{SE}}}$$

By dividing by the estimated standard error, we are *standardizing* the difference between the sample mean and the hypothesized mean $\mu_0$. The resulting **test statistic** tells us how many estimated standard errors our sample mean is from the hypothesized mean.

Just as we can draw thousands of samples and calculate a sample mean for each, we can then calculate a test statistic for each. **The test statistic has its own sampling distribution.**

When the null hypothesis is true and we estimate the standard error using a random sample of size $n$ from a normal population, the sampling distribution of this test statistic is the **t-distribution with $n-1$ degrees of freedom**.

On the next page, we explain *how* the t-distribution is derived."##,
        ),
        (
            "why-t-draft",
            "sampling-error",
            "step-3",
            "b652a8dc6266fd662239e062fb8ceef7",
            "What the t-distribution does",
            "How the t-distribution accounts for uncertainty in the estimated standard error",
            r##"On the last page, we demonstrated that, in the context of null hypothesis significance testing, using the normal distribution instead of the t-distribution to calculate p-values from our test statistics caused us to reject a true null hypothesis too frequently. This error arose because we treated the sampling distribution of our *test statistics* as normal when, in fact, it followed a t-distribution.

Let us now explain *how* the t-distribution fixes this problem.

### Restating the problem

Suppose we have this null hypothesis:

$$H_0: \mu = 2 $$

Suppose we somehow know the true standard error:

$$\mathrm{SE} = 0.2 $$

Then suppose we draw a sample mean of 2.3. Our test statistic, which we call $z$ because it is based upon a population standard deviation, is:

$$z = \frac{2.3 - 2}{0.2} = \frac{0.3}{0.2} = 1.5$$

If we instead *estimated* the standard error to be $0.1$, the test statistic, which we call $t$ because it's based upon a sample standard deviation, would be:

$$t = \frac{2.3 - 2}{0.1} = \frac{0.3}{0.1} = 3$$

Our sample mean is $0.3$ above the hypothesized mean. That difference amounts to $1.5$ true standard errors, but $3$ estimated standard errors--twice as many. If we used the standard normal curve for both, we’d reject the null hypothesis at the 5% level for $t = 3$ but not for $z = 1.5$.

**By what factor did underestimating the standard error increase our test statistic?** We divide $t$ by $z$. To divide by a fraction, we flip it and multiply.

$$\begin{aligned}
\frac{t}{z}&=\frac{3}{1.5}\\[8pt]
&=\frac{0.3}{0.1}\div\frac{0.3}{0.2}\\[8pt]
&=\frac{\cancel{0.3}}{0.1}\times\frac{0.2}{\cancel{0.3}}\\[8pt]
&=\frac{0.2}{0.1}=2
\end{aligned}$$

That $2$ is the multiplier. **Cutting the standard error in half results in a test statistic of *3*, twice the true value 1.5.**

We used the same sample both times, so the $0.3$ canceled out. The same thing happens for any nonzero difference $\bar{x}-\mu_0$. Let’s write that calculation again, this time using $\mathrm{SE}$ for $0.2$ and $\widehat{\mathrm{SE}}$ for $0.1$.

$$\begin{aligned}
\frac{t}{z}&=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}\div\frac{\bar{x}-\mu_0}{\mathrm{SE}}\\[6pt]
&=\frac{\cancel{\bar{x}-\mu_0}}{\widehat{\mathrm{SE}}}\times\frac{\mathrm{SE}}{\cancel{\bar{x}-\mu_0}}\\[6pt]
&=\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}
\end{aligned}$$

That leaves us with the true standard error divided by our estimate.

When we substitute the formulas for both standard errors, the $\sqrt{n}$ terms cancel too.

$$\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}=\frac{\sigma/\sqrt{n}}{s/\sqrt{n}}=\frac{\sigma}{s}$$

So we have formalized a way to quantify how much sampling error affects our test statistic:

$$ t = z \times \frac{\sigma}{s}$$


If we underestimate the population variance, $s$ is smaller than $\sigma$, so $\sigma/s$ is greater than 1. For example, if $s$ is half of $\sigma$, our test statistic doubles in magnitude.

For any given cutoff, how often we reject a true null hypothesis depends on how frequently we underestimate or overestimate the standard error and by how much.

### Simulating the t-distribution

We can simulate the t-distribution without knowing anything about the exact formula for the t-distribution. This will demonstrate that the t-distribution arises from multiplying each z-score by its corresponding $\sigma/s$.

To do this, all we need to do is draw samples from a normal population with a known mean and standard deviation. Our null hypothesis states $\mu = 2$. As in the example above, we set the true standard error to $0.2$ miles. Since $\mathrm{SE} = \sigma/\sqrt{n}$, we adjust the population standard deviation to keep the true standard error the same at each sample size.

$$\sigma = 0.2\sqrt{n}$$

This allows us to calculate:

$$t = z \times \frac{0.2}{\widehat{\mathrm{SE}}}$$

For each draw, we calculate the z-score as:

$$z = \frac{\bar{x} - 2}{0.2}$$

And then multiply it by:

$$\frac{0.2}{s/\sqrt{n}} = \frac{0.2\sqrt{n}}{s} = \frac{\sigma}{s}$$

Below, we simulate one million samples from a normal population and perform the above calculation for each sample.

{{products}}

The first histogram shows the values of $\sigma/s$. Notice how it's skewed to the right. This reflects the asymmetry we described earlier. When we *underestimate* our standard error, it has a larger effect on the magnitude of our test statistic than if we overestimate it by the same percentage.

The second histogram shows what happens when we multiply each $z$ by its corresponding $\sigma/s$. **The products follow a t-distribution.** We generated the histogram without using the formula for the t-distribution. Notice how closely the theoretical t-distribution, drawn in black, follows the bars.

### Comparing simulated and exact t critical values

For a two-sided test, we care about how far $t$ is from zero in either direction. Using our simulated data, we can therefore take the absolute value of each product.

$$|t|=\left|z\times\frac{\sigma}{s}\right|$$

And then plot all of them:

{{cutoffs}}

With the default settings, we’re conducting a two-sided test at the 5% level. We draw the line at the **95th percentile** of $|t|$. The 5% of samples beyond that line include both large negative and large positive values of $t$. Notice how closely the simulated cutoff matches the critical value from the t-distribution.

With larger samples, the percentage error in $s$ tends to be smaller, so $\sigma/s$ tends to be closer to 1. That is why critical values from the t-distribution converge to those from the normal distribution over large samples.

:::details Calculating the critical values without simulation

For each sample, we calculate

$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}.$$

We don’t know how far off $s$ is in a particular sample. But for independent observations from a normal population, we know how $s^2$ varies across samples. With $\nu=n-1$ degrees of freedom, the following quantity has a chi-square distribution.

$$Q=\nu\frac{s^2}{\sigma^2}\sim\chi^2_\nu$$

Dividing by $\nu$, taking the square root, and inverting the ratio gives us

$$\frac{\sigma}{s}=\sqrt{\frac{\nu}{Q}}.$$

Under the null hypothesis, the sample mean and sample variance vary independently. For any proposed cutoffs, we can calculate the probability of exceeding them for each possible value of $\sigma/s$.

We choose the cutoffs that give us the desired tail percentage after averaging those probabilities.

:::"##,
        ),
    ] {
        let slots = Json(crate::cms::extract_slots(body));
        db::query!(
            "UPDATE content_blocks b SET label = {label}, title = {title}, body = {body}, slots = {slots}, updated_at = {now}
             FROM concept_pages p JOIN concepts c ON p.concept_id = c.id
             WHERE b.concept_page_id = p.id AND c.slug = {concept} AND p.slug = {page}
               AND b.block_key = {key} AND NOT b.has_draft AND NOT p.has_draft
               AND md5(jsonb_build_array(b.label, b.title, b.body)::text) = {previous}"
        )
        .update()
        .await?;
    }
    Ok(())
}
