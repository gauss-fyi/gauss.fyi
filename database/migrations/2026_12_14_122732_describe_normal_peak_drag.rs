use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = "Drag the peak to change the mean. Drag either blue point to change the standard deviation.";
    let after = "Drag the orange point left or right to change the mean. Pull it up to narrow the curve or down to widen it. You can also drag either blue point to change the standard deviation.";
    let pattern = format!("%{before}%");
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-1' AND body LIKE {pattern} AND concept_page_id IN (
             SELECT p.id FROM concept_pages p
             JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
         )"
    )
    .update()
    .await?;
    Ok(())
}
