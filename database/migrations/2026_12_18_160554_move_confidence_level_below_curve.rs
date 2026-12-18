use laravel::db::{self, Json, Transaction, col, values};

fn move_control(body: &str) -> String {
    const CONTROL: &str = "{{confidenceLevel}}";
    const CURVE: &str = "{{estimatedCurve}}";
    let Some((before, after)) = body.split_once(CONTROL) else {
        return body.to_owned();
    };
    let Some((explanation, rest)) = after.split_once(CURVE) else {
        return body.to_owned();
    };
    let explanation = explanation.strip_prefix("\n\n").unwrap_or(explanation);
    format!("{before}{explanation}{CURVE}\n\n{CONTROL}{rest}")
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
    let body = move_control(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(move_control),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
