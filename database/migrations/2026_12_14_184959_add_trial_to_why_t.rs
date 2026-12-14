use laravel::db::{self, Json, Transaction, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'"
    )
    .scalar::<i64>()
    .await? else {
        return Ok(());
    };

    let now = laravel::now();
    let title = "Why do we use Student’s t-distribution instead of the normal distribution?";
    db::query!(
        "UPDATE concepts SET title = {title}, updated_at = {now}
         WHERE slug = 'why-t' AND title = 'Why do we use the t-distribution?'"
    )
    .update()
    .await?;
    db::query!("UPDATE content_blocks SET position = position + 1 WHERE concept_page_id = {page_id}")
        .update()
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page_id, block_key: "clinical-trial", position: 0,
            label: "A small clinical trial", title: "How often do we get the wrong answer?",
            body: INTRO, slots: Json(crate::cms::extract_slots(INTRO)),
            has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const INTRO: &str = r#"Suppose we’re testing a blood pressure medication. Each patient takes the medication in one period and a placebo in another, in random order. We subtract their blood pressure on the medication from their blood pressure on the placebo. A positive difference means their blood pressure was lower on the medication.

Let’s start with a drug that has **no effect**. If we repeat the trial thousands of times, how often will we conclude that it changes blood pressure? What happens if we switch to a drug that really does lower blood pressure?"#;
