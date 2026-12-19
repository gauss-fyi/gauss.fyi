use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error' AND NOT p.has_draft"
    )
    .scalar::<i64>()
    .await?
    else {
        return Ok(());
    };

    let now = laravel::now();
    let old = "draw one random sample of {{sampleSize}} cats at a time and calculate two test statistics for that sample";
    let new = "draw independent random samples of {{sampleSize}} cats from a normal population and calculate two test statistics for each sample";
    db::query!(
        "UPDATE content_blocks SET body = replace(body, {old}, {new}),
            draft_body = replace(draft_body, {old}, {new}), updated_at = {now}
         WHERE concept_page_id = {page_id} AND block_key = 'step-1'"
    )
    .update()
    .await?;

    for (key, label, title, body) in [
        ("step-2", "Sample size", "The effect of sample size", SIZES),
        ("step-3", "Critical values", "How the t-distribution corrects the problem", CUTOFFS),
    ] {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
            .update(values! {
                label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)), updated_at: &now,
            })
            .await?;
    }
    db::query!(
        "DELETE FROM content_blocks WHERE concept_page_id = {page_id} AND NOT has_draft
         AND block_key IN ('step-4', 'inline-rejection-runs', 'inline-rejection-differences',
                           'inline-trial-rates-title', 'inline-trial-rates-intro')"
    )
    .delete()
    .await?;
    db::table("concept_pages")
        .filter(col("id").eq(page_id))
        .update(values! { label: "Three-step draft", updated_at: &now })
        .await?;
    Ok(())
}

const SIZES: &str = r#"Because travel distances in our simulated village follow a normal distribution, we can calculate how often we’d reject a true null hypothesis over many samples. We use the same cutoffs of $-1.96$ and $1.96$ for both statistics. We measure the excess over our 5% target in percentage points (pp).

{{rates}}

### Estimating the standard error

Both statistics measure how far our sample mean is from {{mean}} in standard errors. The difference is in the denominator.

{{equations}}

If we underestimate the standard error by half, we double the magnitude of the statistic. If we overestimate it by half, we reduce the magnitude by only a third. The two errors don’t cancel out.

### Distributions of z and t

We drew 10,000 samples of {{sampleSize}} cats each and calculated $z$ and $t$ for every sample. We then counted how often each statistic was outside the cutoffs.

{{histograms}}

With small samples, our estimates of the standard error vary more. That variation produces more extreme values of $t$ in both directions. The [t-distribution](/concepts/t-distribution) has heavier tails than the standard normal distribution."#;

const CUTOFFS: &str = r#"We want to reject a true null hypothesis 5% of the time. For a two-sided test, that leaves 2.5% in each tail.

When we estimate the standard error, we use the [t-distribution](/concepts/t-distribution) with $n-1$ [degrees of freedom](/concepts/degrees-of-freedom/free-values). For a sample of {{sampleSize}} cats, the cutoffs (called critical values) are **±{{critical}}**.

{{tails}}

### The same samples with different cutoffs

Let’s repeat the simulation with the same samples. We still use $\pm 1.96$ for $z$. We can switch between the normal and t critical values for $t$.

{{comparison}}

As we draw more samples, both rejection rates approach 5% when we use the appropriate cutoff for each statistic. We can use the same critical values to construct [95% confidence intervals](/concepts/confidence-intervals)."#;
