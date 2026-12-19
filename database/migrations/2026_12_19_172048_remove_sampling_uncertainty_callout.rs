use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let plain = "The practical consequence is that if we use the normal distribution";
    let callout = format!("> {plain}");
    db::query!(
        "UPDATE content_blocks b
         SET body = replace(b.body, {callout}, {plain}),
             draft_body = replace(b.draft_body, {callout}, {plain}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2'
           AND (strpos(b.body, {callout}) > 0 OR strpos(b.draft_body, {callout}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
