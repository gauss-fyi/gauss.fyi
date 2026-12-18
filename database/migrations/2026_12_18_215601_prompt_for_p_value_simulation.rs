use laravel::db::{self, Json, Transaction, col, values};

fn prompt(body: &str) -> String {
    body.replace(
        "Below, we use simulation to force the null hypothesis be true true, by setting the population mean to {{populationMean}}. We then draw 10,000 samples of size {{sampleSize}} from this population and calculate the mean for each sample.",
        "Suppose the null hypothesis is true and the population mean is {{populationMean}}. We’ll draw 10,000 samples of size {{sampleSize}} from this population and calculate the mean for each sample.",
    )
    .replace(
        "We can quantify how many of those sampled means are as far or farther in either direction from {{populationMean}} as our sample mean of {{sampleMean}}. The below figure visualizes this:",
        "How many of those sample means will be at least as far from {{populationMean}} as our sample mean of {{sampleMean}}, in either direction?",
    )
    .replace(
        "If the true population mean was 2.0 miles, we would expect a value as extreme as {{sampleMean}} **{{percentage}}** of hte time.",
        "If the true population mean were {{populationMean}}, we’d expect a sample mean at least as extreme as {{sampleMean}} about **{{percentage}}** of the time.",
    )
    .replace(
        "We draw 10,000 samples of size {{sampleSize}} and calculate the mean for each sample. How many of those means are at least as far",
        "We’ll draw 10,000 samples of size {{sampleSize}} and calculate the mean for each sample. How many of those means will be at least as far",
    )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = prompt(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(prompt),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
