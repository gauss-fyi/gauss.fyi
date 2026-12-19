use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (old, new) in [
        (
            r#"and calculate two test statistics for each sample. For $z$, we use the population standard deviation $\sigma$. For $t$, we estimate $\sigma$ with the sample standard deviation $s$."#,
            r#"and estimate the population standard deviation with the sample standard deviation $s$. We use the same estimated standard error, $s/\sqrt{n}$, for both tests."#,
        ),
        (
            r#"We apply the same rule to both statistics. We reject $H_0$ if the statistic is below $-1.96$ or above $1.96$. These cutoffs leave about 5% of the [standard normal distribution](/concepts/normal-distribution) in the two tails."#,
            r#"We reject $H_0$ if the sample mean is too far from the hypothesized mean. How far is too far? The [standard normal distribution](/concepts/normal-distribution) gives us cutoffs of $\pm 1.96$ standard errors. The t-distribution gives us cutoffs that depend on the sample size."#,
        ),
        (
            r#"Why does estimating $\sigma$ increase the rejection rate?"#,
            "Why do we reject the null hypothesis more often with the normal cutoffs?",
        ),
        (
            "We use the same cutoffs of $-1.96$ and $1.96$ for both statistics. We measure the excess over our 5% target in percentage points (pp).",
            "The last column shows how much the rejection rate with the normal cutoffs exceeds our 5% target, in percentage points (pp).",
        ),
        (
            "Both statistics measure how far our sample mean is from {{mean}} in standard errors. The difference is in the denominator.",
            "For each sample, we calculate how far the sample mean is from {{mean}} in estimated standard errors. We call this the $t$-statistic.",
        ),
        (
            "### Distributions of z and t",
            "### The same t-statistics with different cutoffs",
        ),
        (
            "We drew 10,000 samples of {{sampleSize}} cats each and calculated $z$ and $t$ for every sample. We then counted how often each statistic was outside the cutoffs.",
            "We drew 10,000 samples of {{sampleSize}} cats each. Both histograms show the same 10,000 $t$-statistics. The red bars show where we reject the null hypothesis.",
        ),
        (
            r#"Let’s repeat the simulation with the same samples. We still use $\pm 1.96$ for $z$. We can switch between the normal and t critical values for $t$."#,
            "Switch between the two sets of cutoffs above to see how much of the t-distribution falls in the tails. Then press **Play** to compare the rejection rates using the same samples.",
        ),
        (
            "As we draw more samples, both rejection rates approach 5% when we use the appropriate cutoff for each statistic. We can use the same critical values to construct",
            "As we draw more samples, the rejection rate with the t cutoffs approaches 5%. With small samples, the normal cutoffs lead us to reject the null hypothesis too often. We can also use the t critical values to construct",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
                draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
             AND b.block_key IN ('step-1', 'step-2', 'step-3')
             AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
