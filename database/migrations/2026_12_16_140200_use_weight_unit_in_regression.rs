use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, previous)) = db::query!(
        "SELECT b.id, b.body FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'linear-regression' AND p.slug = 'heights'
           AND b.block_key = 'step-3' AND NOT b.has_draft"
    )
    .select_one_as::<(i64, String)>()
    .await?
    else {
        return Ok(());
    };
    // A slope is expressed per one displayed unit of weight in either system.
    let body = previous.replace(
        "whose weights differ by 1 kg.",
        "whose weights differ by 1 {{weightUnit}}.",
    );
    if body != previous {
        db::table("content_blocks")
            .filter(col("id").eq(id) & col("body").eq(previous) & col("has_draft").eq(false))
            .update(values! {
                slots: Json(crate::cms::extract_slots(&body)),
                body: body,
                updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}
