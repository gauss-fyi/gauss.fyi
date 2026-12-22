use laravel::db::{self, Json, Transaction, col, values};

const OPENING: &str = r#"### Confidence intervals are based upon a process

Suppose we take repeated samples of the same size from a population. For each sample, we calculate a sample mean and construct an interval around it.

If we construct a {{level}}% confidence interval for each sample, **approximately {{level}}% of those intervals will contain the true population mean.**

{{intervalCoverage}}

### How do we construct a confidence interval?"#;

fn lead_with_coverage(body: &str) -> String {
    let Some((before, after)) = body.split_once("{{intervalCoverage}}") else {
        return body.to_owned();
    };
    if before.contains("### Confidence intervals are based upon a process") {
        return body.to_owned();
    }
    let Some((construction, interpretation)) = before.split_once("### Interpretation") else {
        return body.to_owned();
    };
    let construction = construction.trim();
    let interpretation = interpretation.trim();
    let uncertainty = after.trim();
    format!(
        "{OPENING}\n\n{construction}\n\n{{{{coverageStatistics}}}}\n\n{uncertainty}\n\n### Interpretation\n\n{interpretation}"
    )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = lead_with_coverage(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(lead_with_coverage),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
