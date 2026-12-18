use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-5' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = update_layout(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: &body,
            slots: Json(crate::cms::extract_slots(&body)),
            draft_body: draft.as_deref().map(update_layout),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn update_layout(body: &str) -> String {
    let body = body.replace("With three rows", "With three columns").replace(
        "spayed or neutered cats in each row",
        "spayed or neutered cats in each column",
    );
    if body.contains("{{cats}}") {
        return body;
    }
    body.replacen("\n\n**Cramér’s V**", "\n\n{{cats}}\n\n**Cramér’s V**", 1)
}
