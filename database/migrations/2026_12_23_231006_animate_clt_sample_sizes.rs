use laravel::db::{self, Json, Transaction, col, values};

fn paired_plot(text: &str) -> String {
    text.replace("Below, we simulate 2,000,000 independent sample means from a population uniformly distributed between 0 and 100.", "Below, we simulate 1,000,000 independent sample means at each sample size from a population uniformly distributed between 0 and 100.")
        .replace("{{raw}}", "The top graph shows the sample means in their original units. The bottom graph shows the same sample means after we standardize them.\n\n{{raw}}")
        .replace(r#"Below, we plot the same 2,000,000 sample means, this time showing four standard errors on either side of the population mean. We’ve changed the scale of the graph. The sample means are still in their original units.

{{zoomed}}

Here is the same sampling distribution after we standardize the sample means. We subtract the population mean from each sample mean and divide by the standard error."#, "To standardize the sample means in the bottom graph, we subtract the population mean from each sample mean and divide by the standard error.")
        .replace("{{standardized}}

Notice that the last two graphs have the same shape. Only the units on the horizontal axis have changed.\n\n", "")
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
    let body = paired_plot(&current);
    let draft_body = draft.as_deref().map(paired_plot);
    let slots = crate::cms::extract_slots(&body);
    if slots != ["raw", "score"]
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
