use laravel::db::{self, Json, Transaction, col, values};

fn live_counts(text: &str) -> String {
    text.replace("10,000 samples of {{sampleSize}}", "{{drawCount}} samples of {{sampleSize}}")
        .replace("the same 10,000 $t$-statistics", "the same {{drawCount}} $t$-statistics")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = live_counts(&body);
    let updated_draft = draft.as_deref().map(live_counts);
    if updated != body || updated_draft != draft {
        db::table("content_blocks")
            .filter(col("id").eq(id))
            .update(values! {
                slots: Json(crate::cms::extract_slots(&updated)),
                body: updated, draft_body: updated_draft, updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}
