use laravel::db::{self, Json, Transaction};

const BODY: &str = r#"On the last page, we used simulation to show that relying on the normal distribution to calculate p-values caused us to reject the null hypothesis too frequently, especially when sample sizes were smaller. Using the t-distribution to calculate p-values did not cause this problem.

In our example, **calculating a p-value requires estimating the standard error.** We do not actually know the population standard deviation, so we estimate it using the standard deviation from the sample. When calculating the sample variance, we divide the sum of squared deviations from the sample mean by $n-1$ to avoid underestimating the population variance on average. This is a **bias correction**. [See our explainer on degrees of freedom to understand why.](/concepts/degrees-of-freedom/free-values)

However, even after making this bias correction, we still have a problem. Our estimate of the standard error is subject to **sampling error**. Sometimes we overestimate the standard error and sometimes we underestimate it due to the vagaries of sampling. You might intuitively expect these errors to cancel each other out, but they do not.

Recall that we divide the difference between the sample mean and the hypothesized mean by the estimated standard error to calculate our test statistic.

$$t=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}$$

Suppose we underestimate the standard error by 50%. Our test statistic doubles in magnitude. If we overestimate the standard error by 50%, however, our test statistic decreases in magnitude by only a third. Move the standard error up and down to see how much the test statistic shrinks or grows.

{{seEstimate}}

**Underestimating the standard error has a *larger* effect on the magnitude of our test statistic than overestimating it by the same percentage.** Consequently, we observe **extreme test statistics** more often than the standard normal distribution predicts.

> The practical consequence is that if we use the normal distribution to determine the cutoffs for rejecting the null hypothesis, we will reject a true null hypothesis too often.

### Quantifying the impact of sampling uncertainty

This problem is more pronounced with smaller samples because our estimate of the population standard deviation varies more from sample to sample. We’re more likely to substantially underestimate the standard error and obtain an unusually large test statistic in either direction.

The table shows the **expected rejection rates** for the two sets of cutoffs. The last column shows how much the rejection rate with the normal cutoffs exceeds our 5% target, in percentage points (pp).

{{rates}}"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let slots = Json(crate::cms::extract_slots(BODY));
    db::query!(
        "UPDATE content_blocks b
         SET label = 'Quantifying uncertainty',
             title = 'Quantifying the uncertainty caused by estimating the standard deviation with a sample',
             body = {BODY}, slots = {slots}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2' AND NOT b.has_draft AND NOT p.has_draft
           AND strpos(b.body, '### Estimating the standard error') > 0
           AND strpos(b.body, '### The same t-statistics with different cutoffs') > 0"
    )
    .update()
    .await?;
    Ok(())
}
