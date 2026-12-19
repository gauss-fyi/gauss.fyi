use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (old, new) in [
        (
            "draw 10,000 random samples of {{sampleSize}} cats each and calculate two test statistics for each sample",
            "draw one random sample of {{sampleSize}} cats at a time and calculate two test statistics for that sample",
        ),
        (
            "Click **Simulate again** a few times. Each run adds 10,000 samples. How close does each average get to 5%? Changing the sample size starts a new table.",
            "Click **Draw sample** a few times. Do the two statistics always give us the same decision?",
        ),
        (
            "The theory row shows how often we expect to reject the null hypothesis for a normal population with both cutoffs fixed at ±1.96. Differences from 5% are in percentage points.",
            "The table shows the eight most recent samples. The rejection rates include all samples drawn at this sample size. Differences from 5% are in percentage points (pp).",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
                draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
             AND b.block_key IN ('step-1', 'inline-rejection-runs', 'inline-rejection-differences')
             AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
