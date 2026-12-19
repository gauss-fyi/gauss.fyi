use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET
            label = CASE b.block_key WHEN 'step-2' THEN 'Nature of problem' ELSE 'How it is fixed' END,
            title = CASE WHEN b.block_key = 'step-3'
                THEN 'How the t-distribution accounts for uncertainty in the estimated standard error'
                ELSE b.title END,
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND NOT b.has_draft
           AND ((b.block_key = 'step-2' AND b.label = 'Quantifying uncertainty')
             OR (b.block_key = 'step-3' AND b.label = 'Critical values'
                 AND b.title = 'How the t-distribution corrects the problem'))"
    )
    .update()
    .await?;
    Ok(())
}
