use laravel::db::{self, Json, Transaction, col, values};

const ASIDE: &str = "(When we calculate the sample standard deviation, we divide the sum of squared deviations from the sample mean by $n-1$ before taking the square root. [See why here.](/concepts/degrees-of-freedom/free-values#variance-bias))";

fn update_steps(body: &str) -> String {
    let mut paragraphs = Vec::new();
    let move_aside = body.contains(ASIDE) && body.contains("{{statistics}}");
    for paragraph in body.split("\n\n") {
        match paragraph.trim() {
            "### Statistical inference with the sampling distribution"
            | "The sampling distribution is the conceptual foundation for two familiar tools of statistical inference, **confidence intervals** and **p-values**."
            | "We’ll discuss exactly how to calculate confidence intervals and p-values in another walkthrough."
            | "{{inference}}" => {}
            ASIDE if move_aside => {}
            "{{statistics}}" if move_aside => paragraphs.extend([paragraph, ASIDE]),
            _ => paragraphs.push(paragraph),
        }
    }
    paragraphs.join("\n\n")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, page_id, body, draft)) = db::query!(
        "SELECT b.id, p.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-quantifying-uncertainty' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, i64, String, Option<String>)>()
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
    // Retire saved overrides along with the widget. Previous revisions retain their text.
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page_id) & col("block_key").like("inline-cat-inference-%"))
        .delete()
        .await?;
    Ok(())
}
