use laravel::db::{self, Json, Transaction, col, values};

const FIGURE: &str = "{{standardDeviations}}";

fn remove_comparison(body: &str) -> String {
    let Some((before, after)) = body.split_once(FIGURE) else {
        return body.to_owned();
    };
    let before = before.trim_end();
    let before = before
        .strip_suffix("Those figures are reproduced below.")
        .unwrap_or(before);
    format!("{}\n\n{}", before.trim_end(), after.trim_start())
        .trim()
        .to_owned()
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-standard-error' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = remove_comparison(&body);
    let updated_draft = draft.as_deref().map(remove_comparison);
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
