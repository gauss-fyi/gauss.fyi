use laravel::db::{self, Json, Transaction, col, values};

fn remove_recap(body: &str) -> String {
    body.replace("{{coverageStatistics}}\n\n", "")
        .replace("{{coverageStatistics}}", "")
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
    let revised = remove_recap(&body);
    let revised_draft = draft.as_deref().map(remove_recap);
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
