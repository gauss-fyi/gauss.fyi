use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = "The population mean is fixed. It’s our sample mean and the endpoints of our interval that change from sample to sample.

If we repeatedly drew random samples of size {{sampleSize}} from the population and constructed a confidence interval the same way each time, we’d expect about {{level}}% of those intervals to contain the population mean.";
    let new = "The population mean is fixed, and we typically cannot know it. What we do with confidence intervals is provide one interval from a process that, if repeated with samples of size {{sampleSize}}, would produce intervals containing the true population mean about {{level}}% of the time.";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
             draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'confidence-intervals'
           AND p.slug = 'mean' AND b.block_key = 'step-2'
           AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
