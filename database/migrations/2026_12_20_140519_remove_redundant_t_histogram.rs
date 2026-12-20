use laravel::db::{self, Json, Transaction, col, values};

const HISTOGRAM: &str = r"With **{{df}} degrees of freedom** and a significance level of $\alpha$ = **{{alpha}}**, we use **{{critical}}** to leave **{{tail}}**.

In a simulation, we know $\sigma$, so we can calculate $\sigma/s$ for every sample and estimate how often we get ratios of different sizes. Under the null hypothesis, we draw 10,000 samples of size {{sampleSize}} and calculate $t$ for each sample. We mark the {{outside}} {{extreme}} in red.

{{simulation}}

The simulation gives us **{{estimated}}**. The t-distribution gives us **{{critical}}**.

";

fn remove_histogram(body: &str) -> String {
    body.replace(HISTOGRAM, "")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = remove_histogram(&body);
    let updated_draft = draft.as_deref().map(remove_histogram);
    let slots = crate::cms::extract_slots(&updated);
    if updated.contains("{{simulation}}")
        || updated == body
        || updated_draft
            .as_deref()
            .is_some_and(|text| crate::cms::extract_slots(text) != slots)
    {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(slots), body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
