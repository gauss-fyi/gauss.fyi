use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let old = "samples of size 20, the mean and mode";
    let new = "samples of size 10, the mean and mode";
    db::query!(
        "UPDATE content_blocks SET
            body = replace(body, {old}, {new}),
            draft_body = replace(draft_body, {old}, {new}),
            updated_at = {now}
         WHERE block_key = 'step-normal-approximation'
           AND (strpos(body, {old}) > 0 OR strpos(draft_body, {old}) > 0)
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           )"
    )
    .update()
    .await?;
    Ok(())
}
