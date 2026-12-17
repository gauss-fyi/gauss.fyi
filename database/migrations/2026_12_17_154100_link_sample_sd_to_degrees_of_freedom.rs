use laravel::db::{self, Json, Transaction, col, values};

const ASIDE: &str = "(When we calculate the sample standard deviation, we divide the sum of squared deviations from the sample mean by $n-1$ before taking the square root. [See why here.](/concepts/degrees-of-freedom/free-values#variance-bias))";

fn update_steps(body: &str) -> String {
    const WIDTH: &str = "The standard error determines the width of this curve.";
    const EMPTY_STEP: &str = "### Step 4. Draw the normal curve using the sample mean and estimated standard error\n\n{{estimatedCurve}}";
    let updated = body.replace(
        "We use our estimated standard error to set the width of the curve.",
        WIDTH,
    )
    .replace(
        "Estimating the population standard deviation introduces additional uncertainty, especially with small samples.",
        ASIDE,
    );
    // Fresh lessons have just the heading and chart, without the editor's surrounding prose.
    if updated.contains(EMPTY_STEP) && !updated.contains(ASIDE) {
        updated.replacen("{{estimatedCurve}}", &format!("{WIDTH}\n\n{{{{estimatedCurve}}}}\n\n{ASIDE}"), 1)
    } else {
        updated
    }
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
    let updated = update_steps(&body);
    let updated_draft = draft.as_deref().map(update_steps);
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
