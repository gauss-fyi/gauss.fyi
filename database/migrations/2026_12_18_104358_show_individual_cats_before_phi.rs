use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-4' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = insert_table(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: &body,
            slots: Json(crate::cms::extract_slots(&body)),
            draft_body: draft.as_deref().map(insert_table),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn insert_table(body: &str) -> String {
    if body.contains("{{cats}}") {
        return body.to_owned();
    }
    let marker = "If we calculate Pearson";
    let at = body
        .find(marker)
        .or_else(|| body.find("{{counts}}"))
        .unwrap_or(body.len());
    format!("{}{{{{cats}}}}\n\n{}", &body[..at], &body[at..])
}
