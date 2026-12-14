use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = "When we calculate residuals in a sample";
    let after = "When we calculate deviations in a sample";
    let pattern = format!("%{before}%");
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-3' AND body LIKE {pattern} AND NOT has_draft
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
