use laravel::db::{self, Json, Transaction, col, values};

const OLD: &str = "Suppose we take repeated samples of the same size from a population. For each sample, we calculate a sample mean and construct an interval around it.

If we construct a {{level}}% confidence interval for each sample, **approximately {{level}}% of those intervals will contain the true population mean.**";

const NEW: &str = "Suppose we take repeated samples of size {{sampleSize}} from a population. For each sample, we calculate the sample mean and estimate its standard error by dividing the sample standard deviation by the square root of the sample size.

To construct a {{level}}% confidence interval, we multiply the estimated standard error by {{criticalValue}}. We subtract that amount from the sample mean to get the lower bound and add it to the sample mean to get the upper bound.

If we repeat this process many times, **approximately {{level}}% of those intervals will contain the true population mean.**";

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let revised = body.replace(OLD, NEW);
    let revised_draft = draft.as_deref().map(|text| text.replace(OLD, NEW));
    if revised == body && revised_draft == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&revised)),
            body: revised,
            draft_body: revised_draft,
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
