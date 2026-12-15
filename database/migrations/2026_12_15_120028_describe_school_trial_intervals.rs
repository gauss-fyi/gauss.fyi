use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let original = "Each row shows the same trial twice. The dot is the mean difference and the line is its 95% confidence interval. Red marks a false positive. Arrows mark intervals that extend off the graph. Select a row to compare the two intervals. We round only for display.";
    let empty = "{{trialControls}}\n\n{{trialResults}}";
    let caption = "Each line represents one trial. The dot is the difference in mean scores between the treatment and control groups.";
    let with_caption = empty.replace("\n\n", &format!("\n\n{caption}\n\n"));
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET
            body = replace(replace(body, {original}, {caption}), {empty}, {with_caption}),
            draft_body = replace(replace(draft_body, {original}, {caption}), {empty}, {with_caption}),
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
