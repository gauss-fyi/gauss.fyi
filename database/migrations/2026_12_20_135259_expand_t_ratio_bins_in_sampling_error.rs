use laravel::db::{self, Json, Transaction, col, values};

const PREVIOUS: &str = r"For each row, we show $\sigma/s$ for the sample just beyond the simulated cutoff. Select a row to see the calculation for that sample.

{{cutoffs}}

{{ratioMath}}";

const TABLE: &str = r"### Each range of $\sigma/s$ contributes to the rejection rate

What if we multiply the normal cutoff by the average of $\sigma/s$? We can compare the rejection rate we get with this adjustment to the rates we get using the normal and t cutoffs.

We simulate 10 million values each of $|z|$ and $\sigma/s$. Under the null hypothesis in our example, these are independent. We group both into bins of width $0.001$. For each combination of bins, we multiply their midpoints to approximate $|t|$ and their weights to find how often that combination occurs.

Each row’s weight is the proportion of samples in that range of $\sigma/s$. Multiplying the weight by the rejection rate within the row gives us its contribution to the overall rejection rate in percentage points (pp).

Select a range to see smaller bins.

{{cutoffs}}

To find the grid cutoff, we start with the largest values of $|t|$ and add their weights until we reach the chosen significance level. For a one-sided test we count only half of each weight, since either sign is equally likely.";

fn expand_bins(body: &str) -> String {
    if !body.contains(PREVIOUS) {
        return body.to_owned();
    }
    let larger = r"With larger samples, $s$ tends to be closer to $\sigma$. We can move the critical values closer to zero and keep the same significance level.";
    let mut text = body.replace(PREVIOUS, TABLE);
    if text.contains(larger) {
        text = text
            .replace(&format!("{larger}\n\n"), "")
            .replace(TABLE, &format!("{TABLE}\n\n{larger}"));
    }
    text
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
    let updated = expand_bins(&body);
    let updated_draft = draft.as_deref().map(expand_bins);
    let slots = crate::cms::extract_slots(&updated);
    if updated.contains("{{ratioMath}}")
        || updated == body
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
