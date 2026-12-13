use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET position = CASE block_key WHEN 'tech-stack' THEN 2 WHEN 'ai-statement' THEN 3 END,
             updated_at = {now}
         WHERE block_key IN ('tech-stack', 'ai-statement')
           AND concept_page_id IN (SELECT id FROM concept_pages WHERE concept_id IS NULL AND slug = 'about')"
    )
    .update()
    .await?;

    Ok(())
}
