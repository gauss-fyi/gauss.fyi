use laravel::db::{self, Json, Transaction, col, values};

fn add_simulation(body: &str) -> String {
    if body.contains("{{intervalCoverage}}") {
        return body.to_owned();
    }
    let at = body.find("### Quantifying uncertainty").unwrap_or(body.len());
    let (before, after) = body.split_at(at);
    format!("{}\n\n{{{{intervalCoverage}}}}\n\n{after}", before.trim_end())
}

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
    let body = add_simulation(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(add_simulation),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
