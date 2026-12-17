use laravel::db::{self, Json, Transaction, col, values};

const FIGURE: &str = "{{drawCounts}}";
const ORIGINAL: &str =
    "### Even with relative few sample draws from a population, the approximation is pretty accurate";
const EDITED: &str =
    "### Even with relatively few sample draws from a population, the approximation is pretty accurate";
const CAPTION: &str = "Researchers typically only draw one sample from the sampling distribution. But if they drew many, it doesn't take long to approach normality.";

fn remove_comparison(body: &str) -> String {
    let Some((before, after)) = body.split_once(FIGURE) else {
        return body.to_owned();
    };
    // Remove only the known text immediately adjacent to this figure, keeping other edits.
    let before = before.trim_end();
    let before = before
        .strip_suffix(EDITED)
        .or_else(|| before.strip_suffix(ORIGINAL))
        .unwrap_or(before);
    let after = after.trim_start();
    let after = after.strip_prefix(CAPTION).unwrap_or(after);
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
           AND b.block_key = 'step-normal-approximation' FOR UPDATE OF b"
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
