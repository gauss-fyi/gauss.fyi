use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, previous)) = db::query!(
        "SELECT b.id, b.body FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2' AND NOT b.has_draft"
    )
    .select_one_as::<(i64, String)>()
    .await?
    else {
        return Ok(());
    };
    let body = previous.replace(
        r"$$z=\frac{\bar{x}-7}{1/\sqrt n}\qquad t=\frac{\bar{x}-7}{s/\sqrt n}$$",
        "{{scoreEquation}}",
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
