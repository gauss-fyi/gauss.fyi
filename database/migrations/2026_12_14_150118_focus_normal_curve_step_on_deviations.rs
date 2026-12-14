use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = r"When we calculate deviations in a sample, we subtract the sample mean $\bar{x}$ from each value $x$. Here we subtract the population mean $\mu$ instead.";
    let after = r"When we calculate deviations in service of calculating a standard deviation, we subtract the mean $\mu$ from each value $x$.";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET label = CASE WHEN label = 'Distance from the mean' THEN 'Deviation from the mean' ELSE label END,
             title = CASE WHEN title = 'How far is x from the mean?' THEN 'The deviation of x from the mean' ELSE title END,
             body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-3' AND NOT has_draft
           AND (label = 'Distance from the mean' OR title = 'How far is x from the mean?' OR strpos(body, {before}) > 0)
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p
               JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
           )"
    )
    .update()
    .await?;
    Ok(())
}
