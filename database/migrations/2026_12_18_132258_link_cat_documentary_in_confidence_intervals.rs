use laravel::db::{self, Transaction};

const LINK: &str = "[NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc)";

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let placeholder = "[[ nova link ]]";
    let original = "Imagine a cat village of our own.";
    let introduction = format!("In our explainer on sampling distributions, we used the example of a village of cats, where we want to estimate how far the average cat travels each day. This example is inspired by {LINK}.");
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET
             body = replace(replace(b.body, {placeholder}, {LINK}), {original}, {introduction}),
             draft_body = replace(replace(b.draft_body, {placeholder}, {LINK}), {original}, {introduction}),
             updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'confidence-intervals'
           AND p.slug = 'mean' AND b.block_key = 'step-1'"
    )
    .update()
    .await?;
    Ok(())
}
