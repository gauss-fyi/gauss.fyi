use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let previous = "Choose one value to hold fixed. Move either of the other two sliders to see how they’re related.";
    let hint = "Use the slider to change $z$ or $t$. Select a row in the table to change $s$.";
    db::query!(
        "UPDATE content_blocks b SET
            body = replace(b.body, {previous}, {hint}),
            draft_body = replace(b.draft_body, {previous}, {hint}),
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3'
           AND (strpos(b.body, {previous}) > 0 OR strpos(b.draft_body, {previous}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
