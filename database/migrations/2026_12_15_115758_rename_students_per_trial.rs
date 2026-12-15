use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET
            body = replace(body, 'students per trial', 'students per experiment'),
            draft_body = replace(draft_body, 'students per trial', 'students per experiment'),
            updated_at = {now}
         WHERE block_key IN ('clinical-trial', 'inline-trial-count-key')
           AND (body LIKE '%students per trial%' OR draft_body LIKE '%students per trial%')
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
