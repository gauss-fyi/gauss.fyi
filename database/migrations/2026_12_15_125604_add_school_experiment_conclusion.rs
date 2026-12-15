use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let results = "%{{trialResults}}";
    let closing = "\n\nThe above exercise shows us that the t-distribution does in fact make our inferences more precise. On the next page, we'll look at why.";
    db::query!(
        "UPDATE content_blocks SET
            body = CASE WHEN body LIKE {results} THEN body || {closing} ELSE body END,
            draft_body = CASE WHEN draft_body LIKE {results} THEN draft_body || {closing} ELSE draft_body END,
            updated_at = {now}
         WHERE block_key = 'clinical-trial'
           AND (body LIKE {results} OR draft_body LIKE {results})
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
