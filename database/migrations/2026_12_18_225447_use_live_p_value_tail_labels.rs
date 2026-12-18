use laravel::db::{self, Json, Transaction, col, values};

fn tail_labels(body: &str) -> String {
    body.replace(
        "at least as far from {{populationMean}} as our sample mean of {{sampleMean}}, in either direction?",
        "{{criterion}}?",
    )
    .replace(
        "at least as far from {{populationMean}} as ours, in either direction?",
        "{{criterion}}?",
    )
    .replace("had a mean at least that far away.", "had a mean {{comparison}}.")
    .replace("**two-sided p-value**", "**{{sided}} p-value**")
    .replace(
        "a sample mean at least as extreme as {{sampleMean}}",
        "a sample mean {{extreme}} {{sampleMean}}",
    )
    .replace(
        "We counted both tails because we asked",
        "In a two-sided test, we count both tails because we ask",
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
    let body = tail_labels(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(tail_labels),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
