use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let sentence = "provided the normal approximation works well.";
    let linked = format!(
        "{sentence} [See here for an example of where the normal approximation can fail.](/concepts/sampling-distribution/sample-means?n=5&indoor=1#normal-approximation)"
    );
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET
             body = replace(b.body, {sentence}, {linked}),
             draft_body = replace(b.draft_body, {sentence}, {linked}),
             updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'confidence-intervals'
           AND p.slug = 'mean' AND b.block_key = 'step-2'"
    )
    .update()
    .await?;
    Ok(())
}
