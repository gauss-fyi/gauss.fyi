use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for &(slug, simulation, title, steps) in LESSONS {
        let Some(page_id) = db::query!(
            "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = {slug} AND p.slug = {simulation} AND NOT p.has_draft"
        )
        .scalar::<i64>()
        .await?
        else {
            continue;
        };
        db::table("concepts")
            .filter(col("slug").eq(slug))
            .update(values! { title: title, updated_at: &now })
            .await?;
        db::table("concept_pages")
            .filter(col("id").eq(page_id))
            .update(values! { title: title, published_at: &now, updated_at: &now })
            .await?;
        for &(key, label, heading, body) in steps {
            db::table("content_blocks")
                .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
                .update(values! {
                    label: label, title: heading, body: body, slots: Json(crate::cms::extract_slots(body)), updated_at: &now,
                })
                .await?;
        }
    }
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, '(/concepts/why-t-draft/sampling-error)', '(/concepts/why-t)'), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 't-distribution' AND NOT b.has_draft AND NOT p.has_draft
         AND b.body LIKE '%(/concepts/why-t-draft/sampling-error)%'"
    )
    .update()
    .await?;
    Ok(())
}

type Step = (&'static str, &'static str, &'static str, &'static str);
const LESSONS: &[(&str, &str, &str, &[Step])] = &[
    ("student-t", "overview", "What is the t-distribution?", &[
        ("step-1", "Heavier tails", "How does the t-distribution differ from the normal distribution?", r#"Student’s **t-distribution** is a symmetric, bell-shaped probability distribution centered at zero. Its tails are heavier than those of the [standard normal distribution](/concepts/normal-distribution). This makes values far from zero more likely.

The t-distribution is used to calculate [confidence intervals](/concepts/confidence-intervals) and [p-values](/concepts/p-values) when we estimate the standard error from a sample. For example, we use it to test whether a population mean differs from a particular value or whether a coefficient in a linear regression differs from zero.

{{comparison}}

The normal distribution has two parameters, the mean $\mu$ and standard deviation $\sigma$. The standard t-distribution shown above has one parameter, the degrees of freedom.

### Degrees of freedom

The shape of the t-distribution depends on its degrees of freedom. For a single sample mean, we have $n-1$ degrees of freedom. For example, a sample of 5 observations gives 4 degrees of freedom. [Learn more about degrees of freedom here.](/concepts/degrees-of-freedom/free-values)

As the degrees of freedom increase, the t-distribution approaches the standard normal distribution. Click “Play” below to watch the t-distribution converge to the normal distribution, starting at 1 degree of freedom.

{{convergence}}

[Why do we use the t-distribution instead of the normal distribution?](/concepts/why-t)"#),
    ]),
    ("why-t-draft", "sampling-error", "Why do we use Student’s t-distribution instead of the normal distribution?", &[
        ("step-1", "Sampling uncertainty", "Sampling uncertainty and the null hypothesis", r#"{{cat}} In our walkthroughs on [sampling distributions](/concepts/sampling-distribution/sample-means), [confidence intervals](/concepts/confidence-intervals), and [p-values](/concepts/p-values), we have used a simulated village of cats, where we measure how far each travels in any one day. The example is based upon [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc).

In the p-values walkthrough, we used null hypothesis significance testing (NHST) to test whether a sample provided enough evidence to reject the hypothesis that cats travelled {{mean}} per day on average. We will use these same hypotheses here to illustrate why we use the [t-distribution](/concepts/t-distribution) when making inferences about sample means:

**Null hypothesis** $H_0: \mu =$ {{mean}} per day

**Alternative hypothesis** $H_a: \mu \ne$ {{mean}} per day

Here, we will again force **the null hypothesis to be true**, by drawing samples from a simulated population of cat travel distances with a mean of {{mean}} and a standard deviation of {{sd}}.

We’ll set our significance level to $\alpha=0.05$. Since we know the null hypothesis is true, we make a mistake any time we reject it. Over many samples, we should mistakenly reject the null hypothesis about **5% of the time**. If we reject the null hypothesis more than 5% of the time, we will reject the null hypothesis too often.

### Rejection rates when the null hypothesis is true

In this illustration, we draw independent random samples of {{sampleSize}} cats and estimate the population standard deviation with the sample standard deviation $s$. In the real world, we do not know either the sample mean or standard deviation and have to estimate it, so we use the same estimated standard error, $s/\sqrt{n}$, for both tests.

We reject $H_0$ if the sample mean's p-value is lower than 0.05. For the normal distribution, that is whenever a sample’s z-score is past $\pm 1.96$ standard errors. For the t-distribution, the cutoffs depend on the sample size.

{{scores}}

Try changing the sample sizes up and down. You will notice that the t cutoffs keep the rejection rate close to 5% at every sample size in this simulation. On the other hand, the normal distribution's z-scores cause us to reject the null hypothesis more than is justified; this mistake happens more frequently with lower sample sizes.

On the next page we will show exactly this relationship systematically."#),
        ("step-2", "Quantifying the problem", "Quantifying the uncertainty caused by estimating the standard deviation with a sample", r#"On the last page, we used simulation to show that relying on the normal distribution to calculate p-values caused us to reject the null hypothesis too frequently, especially when sample sizes were smaller. Using the t-distribution to calculate p-values did not cause this problem.

In our example, **calculating a p-value requires estimating the standard error.** We do not actually know the population standard deviation, so we estimate it using the standard deviation from the sample. When calculating the sample variance, we divide the sum of squared deviations from the sample mean by $n-1$ to avoid underestimating the population variance on average. This is a **bias correction**. [See our explainer on degrees of freedom to understand why.](/concepts/degrees-of-freedom/free-values)

This correction makes $s^2$ an unbiased estimate of $\sigma^2$, though $s$ itself still runs slightly low on average. Our estimate of the standard error is subject to **sampling error**. Sometimes we overestimate the standard error and sometimes we underestimate it due to the vagaries of sampling. You might intuitively expect these errors to cancel each other out, but they do not.

Recall that we divide the difference between the sample mean and the hypothesized mean by the estimated standard error to calculate our test statistic.

$$t=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}$$

Suppose we underestimate the standard error by 50%. We divide by $0.5$ times the true standard error, so our test statistic doubles in magnitude. If we overestimate it by 50%, we divide by $1.5$ times the true standard error, so our test statistic decreases in magnitude by only a third. Move the standard error up and down to see how much the test statistic shrinks or grows.

{{seEstimate}}

**Underestimating the standard error has a *larger* effect on the magnitude of our test statistic than overestimating it by the same percentage.**

The figure holds the sample mean fixed. Across repeated samples, both the sample mean and the estimated standard error vary. A small denominator can turn even a modest difference between the sample mean and the hypothesized mean into a large test statistic. When we account for how often each estimate of the standard error occurs, we get more **extreme test statistics** than the standard normal distribution predicts.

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

On the next page, we explain *how* the t-distribution is derived."#),
        ("step-3", "What the t-distribution does", "How the t-distribution accounts for uncertainty in the estimated standard error", r#"On the last page, we demonstrated that, in the context of null hypothesis significance testing, using the normal distribution instead of the t-distribution to calculate p-values from our test statistics caused us to reject a true null hypothesis too frequently. This error arose because we treated the sampling distribution of our *test statistics* as normal when, in fact, it followed a t-distribution.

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

That $2$ is the multiplier. **Halving the standard error doubled our test statistic** from $1.5$ to $3$.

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

:::"#),
    ]),
];
