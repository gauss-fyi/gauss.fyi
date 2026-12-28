use laravel::db::{self, Json, Transaction, col, values};

fn separate_curve(text: &str) -> String {
    text.replace(
        "### Compare to the standard normal distribution",
        "### Compare to the standard normal curve\n\n{{compare}}",
    )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let revised = separate_curve(&body);
    if revised == body {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&revised)),
            body: revised,
            draft_body: draft.as_deref().map(separate_curve),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
