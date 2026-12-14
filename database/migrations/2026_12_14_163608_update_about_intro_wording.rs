use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET body = replace(body, 'explainers', 'explanations'), updated_at = {now}
         WHERE concept_page_id IN (SELECT id FROM concept_pages WHERE concept_id IS NULL AND slug = 'about')
           AND block_key = 'intro' AND strpos(body, 'explainers') > 0"
    )
    .update()
    .await?;
    Ok(())
}
