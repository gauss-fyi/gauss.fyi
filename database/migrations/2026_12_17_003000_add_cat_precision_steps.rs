use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((page,)) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'"
    )
    .select_one_as::<(i64,)>()
    .await?
    else {
        return Ok(());
    };

    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("position").ge(5))
        .increment("position", 2)
        .await?;
    for (position, key, title) in [
        (5, "step-standard-error", "Standard error"),
        (6, "step-quantifying-uncertainty", "Quantifying uncertainty"),
    ] {
        let body = "{{samples}}";
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page, block_key: key, position: position,
                label: title, title: title, slots: Json(crate::cms::extract_slots(body)), body: body,
                has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}
