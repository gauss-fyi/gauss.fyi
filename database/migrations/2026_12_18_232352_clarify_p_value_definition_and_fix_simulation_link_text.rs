use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let definition = "A p-value quantifies the probability of observing a result at least as extreme as ours if the null hypothesis is true.";
    let now = laravel::now();
    for (step, old, new) in [
        (
            "step-1",
            "P-values only make sense in the context of null hypothesis significance testing: a p-value quantifies how probable an observed value, like a sample mean, is in comparison to a value specified in a null hypothesis.",
            definition,
        ),
        (
            "step-1",
            "It is a common practice in statistics to declare a null hypothesis.",
            definition,
        ),
        (
            "step-2",
            "To better understanding the logic",
            "To better understand the logic",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks SET
                body = replace(body, {old}, {new}),
                draft_body = replace(draft_body, {old}, {new}),
                updated_at = {now}
             WHERE block_key = {step} AND concept_page_id IN (
                 SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
                 WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
             ) AND (strpos(body, {old}) > 0 OR strpos(draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
