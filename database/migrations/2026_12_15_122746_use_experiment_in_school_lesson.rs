use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET
            body = replace(replace(body, 'a randomized trial', 'a randomized experiment'),
                'Each line represents one trial.', 'Each line represents one experiment.'),
            draft_body = replace(replace(draft_body, 'a randomized trial', 'a randomized experiment'),
                'Each line represents one trial.', 'Each line represents one experiment.'),
            updated_at = {now}
         WHERE block_key = 'clinical-trial' AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
