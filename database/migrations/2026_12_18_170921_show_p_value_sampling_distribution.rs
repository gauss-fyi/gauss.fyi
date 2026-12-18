use laravel::db::{self, Json, Transaction, col, values};

fn add_sampling_distribution(body: &str) -> String {
    const POPULATION: &str = "{{population}}";
    const HISTOGRAM: &str = "{{samplingDistribution}}";
    const CAPTION: &str = "\n\nThe above figure shows an approximation of the sampling distribution. We simulated 10,000 samples of size {{sampleSize}} from our population of cats.";
    let Some((before, after)) = body.split_once(POPULATION) else {
        return body.to_owned();
    };
    // Only move the original caption. Leave any edits to it in place.
    let (caption, rest) = if after.contains(CAPTION) {
        (CAPTION, after.replacen(CAPTION, "", 1))
    } else {
        ("", after.to_owned())
    };
    format!("{before}{POPULATION}\n\n{HISTOGRAM}{caption}{rest}")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_sampling_distribution(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(add_sampling_distribution),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
