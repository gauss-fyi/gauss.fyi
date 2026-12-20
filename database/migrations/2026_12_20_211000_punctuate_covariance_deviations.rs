use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = "A deviation can be positive, negative or zero.";
    let new = "A deviation can be positive, negative, or zero.";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
             draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'covariance'
           AND p.slug = 'paired-data' AND b.block_key = 'step-3'
           AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
