use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let table = "{{rates}}";
    let transition = "\n\nOn the next page, we explain *how* the t-distribution addresses the above problem.";
    db::query!(
        "UPDATE content_blocks b SET body = rtrim(b.body) || {transition}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2' AND NOT b.has_draft
           AND right(rtrim(b.body), length({table})) = {table}"
    )
    .update()
    .await?;
    Ok(())
}
