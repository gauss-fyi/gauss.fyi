use laravel::db::{self, Json, Transaction, col, values};

const SCORE_EXAMPLE: &str = r#":::details What does a z-score tell us?

A sample mean of 55 is always 5 units above the population mean. How many standard errors is that? The answer depends on the sample size.

{{score}}

When the normal approximation is good, we can use the area to the right of this z-score on the [standard normal curve](/concepts/normal-distribution) to estimate how often we’d get a sample mean of 55 or more.

:::"#;

fn revise(text: &str) -> String {
    text.replace("However, as the sample size increases and the standard error decreases,", "As the sample size increases and the standard error decreases,")
        .replace("Remember, for independent observations", "### Why variance collapses as sample sizes increase toward infinity\n\nRemember, for independent observations")
        .replace("To standardize the sample means in the bottom graph,", "### Why variance collapse does not happen on the standard normal curve\n\nTo standardize the sample means in the bottom figure above,")
        .replace("standard deviation of 1. As the sample size increases,", "standard deviation of 1. By standardizing, we constrain the standard deviation to be 1.\n\nAs the sample size increases,")
        .replace(SCORE_EXAMPLE, "On the next page, we discuss a related topic: why the central limit theorem requires postive, finite variance.")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, current, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND b.block_key = 'step-4' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT standardization step"))?;
    let body = revise(&current);
    let draft_body = draft.as_deref().map(revise);
    let slots = crate::cms::extract_slots(&body);
    if slots != ["raw"]
        || draft_body
            .as_deref()
            .is_some_and(|text| crate::cms::extract_slots(text) != slots)
    {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, slots: Json(slots), draft_body: draft_body, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
