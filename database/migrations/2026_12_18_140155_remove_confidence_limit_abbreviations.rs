use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let lower = "{{lower95}}";
    let upper = "{{upper95}}";
    let labeled_lower = "{{lower95}} (LL)";
    let labeled_upper = "{{upper95}} (UL)";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET
             body = replace(replace(b.body, {labeled_lower}, {lower}), {labeled_upper}, {upper}),
             draft_body = replace(replace(b.draft_body, {labeled_lower}, {lower}), {labeled_upper}, {upper}),
             updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'confidence-intervals'
           AND p.slug = 'mean' AND b.block_key = 'step-1'"
    )
    .update()
    .await?;
    Ok(())
}
