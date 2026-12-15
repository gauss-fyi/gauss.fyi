use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let prompt = "Try changing the score SD from 4 points to 2 and repeating the same trials. The differences in means and the widths of the intervals are both cut in half. The same intervals still include zero.\n\n";
    let original = "The true mean score in both groups is 85.\n\n";
    let fixed = "The true mean score in both groups is 85. The true standard deviation is 5.\n\n";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET
            body = replace(replace(body, {prompt}, ''), {original}, {fixed}),
            draft_body = replace(replace(draft_body, {prompt}, ''), {original}, {fixed}),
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
