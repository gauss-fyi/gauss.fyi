use laravel::db::{self, Json, Transaction, col, values};

fn choose_tails(body: &str) -> String {
    body.replace("in the two tails of the [t-distribution](/concepts/t-distribution).",
        "in one or both tails of the [t-distribution](/concepts/t-distribution).")
    .replace("With **{{df}} degrees of freedom**, the critical values **±{{critical}}** leave **{{target}}** in the two tails combined, or {{half}} in each tail.",
        r"With **{{df}} degrees of freedom** and a significance level of $\alpha$ = **{{alpha}}**, we use **{{critical}}** to leave **{{tail}}**.")
    .replace("samples of {{sampleSize}} cats each", "samples of size {{sampleSize}}")
    .replace("We move the cutoffs until the {{outside}} $t$-statistics farthest from zero lie outside them.",
        "We mark the {{outside}} {{extreme}} in red.")
    .replace("Our simulated critical values are **±{{estimated}}**. The true critical values are **±{{critical}}**.",
        "The simulation gives us **{{estimated}}**. The t-distribution gives us **{{critical}}**.")
    .replace("and still leave the same percentage in the tails.", "and keep the same significance level.")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = choose_tails(&body);
    let updated_draft = draft.as_deref().map(choose_tails);
    let slots = crate::cms::extract_slots(&updated);
    if updated == body
        || updated_draft
            .as_deref()
            .is_some_and(|text| crate::cms::extract_slots(text) != slots)
    {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(slots), body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
