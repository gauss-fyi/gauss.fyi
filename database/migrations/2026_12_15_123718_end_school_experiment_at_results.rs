use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let closing = "\n\nTry increasing the number of students per experiment. What happens to the gap between the two false positive rates?\n\nWhy does this happen?";
    db::query!(
        "UPDATE content_blocks SET
            body = replace(body, {closing}, ''),
            draft_body = replace(draft_body, {closing}, ''),
            updated_at = {now}
         WHERE block_key = 'clinical-trial'
           AND (strpos(body, {closing}) > 0 OR strpos(draft_body, {closing}) > 0)
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
