use laravel::db::{self, Json, Transaction, col, values};

fn insert_figure(body: &str) -> String {
    if body.contains("{{seEstimate}}") {
        return body.to_owned();
    }
    let mut paragraphs: Vec<_> = body.split("\n\n").collect();
    let position = paragraphs.iter().position(|paragraph| paragraph.contains("underestimate the standard error by"));
    let index = position.map_or_else(
        || paragraphs.iter().position(|p| p.trim() == "{{rates}}").unwrap_or(paragraphs.len()),
        |i| i + 1,
    );
    paragraphs.insert(index, "{{seEstimate}}");
    paragraphs.join("\n\n")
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
    let updated = insert_figure(&body);
    let updated_draft = draft.as_deref().map(insert_figure);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&updated)),
            body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
