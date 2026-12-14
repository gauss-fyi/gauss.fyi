use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET label = CASE
                WHEN block_key = 'step-4' AND label = 'The bell shape' THEN 'Making it bell shaped'
                WHEN block_key = 'step-5' AND label = 'The area under the curve' THEN 'To a probability distribution'
                ELSE label END,
             title = CASE WHEN block_key = 'step-5' AND title = 'Why do we divide by σ√(2π)?'
                THEN 'Why do we divide by σ√(2π) to scale to a probability distribution?' ELSE title END,
             updated_at = {now}
         WHERE NOT has_draft
           AND ((block_key = 'step-4' AND label = 'The bell shape')
             OR (block_key = 'step-5' AND (label = 'The area under the curve' OR title = 'Why do we divide by σ√(2π)?')))
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p
               JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
           )"
    )
    .update()
    .await?;
    Ok(())
}
