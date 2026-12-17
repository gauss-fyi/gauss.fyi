use laravel::db::{self, Json, Transaction, col, values};

fn add_example(body: &str) -> String {
    if body.contains("{{inference}}") {
        return body.to_owned();
    }
    format!(
        "{}\n\nWe’ll discuss exactly how to calculate confidence intervals and p-values in another walkthrough.\n\n{{{{inference}}}}",
        body.trim_end()
    )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-quantifying-uncertainty' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = add_example(&body);
    let updated_draft = draft.as_deref().map(add_example);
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
