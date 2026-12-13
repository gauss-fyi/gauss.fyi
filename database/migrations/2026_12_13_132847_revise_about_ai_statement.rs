use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = "In all cases, I have carefully reviewed this text. In nearly all cases the text itself is edited and reworked to meet my standards.";
    let new = "Any AI-generated text used is always edited and reworked to meet my standards.";
    let now = laravel::now();

    db::query!(
        "UPDATE content_blocks
         SET body = replace(body, {old}, {new}),
             draft_body = replace(draft_body, {old}, {new}),
             updated_at = {now}
         WHERE block_key = 'ai-statement'
           AND concept_page_id IN (SELECT id FROM concept_pages WHERE concept_id IS NULL AND slug = 'about')
           AND (body LIKE '%' || {old} || '%' OR draft_body LIKE '%' || {old} || '%')"
    )
    .update()
    .await?;

    Ok(())
}
