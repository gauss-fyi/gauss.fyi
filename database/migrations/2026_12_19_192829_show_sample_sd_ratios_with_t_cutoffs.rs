use laravel::db::{self, Json, Transaction, col, values};

const RATIO: &str = r"On the last page, we showed that underestimating the standard error has a larger effect on the magnitude of our test statistic than overestimating it by the same percentage.

Because we divide by the standard error, using our estimate multiplies the test statistic by the ratio of the true standard error to our estimate.

$$\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}=\frac{\sigma/\sqrt{n}}{s/\sqrt{n}}=\frac{\sigma}{s}$$

If we underestimate the population variance, $s$ is smaller than $\sigma$, so $\sigma/s$ is greater than 1. For example, if $s$ is half of $\sigma$, our test statistic doubles in magnitude.";

fn show_ratios(body: &str) -> String {
    if !body.contains("{{cutoffs}}") || body.contains("{{ratioMath}}") {
        return body.to_owned();
    }
    body.replace("For any given cutoff, how often", &format!("{RATIO}\n\nFor any given cutoff, how often"))
        .replace("We can approximate these values by sampling.", r"In a simulation, we know $\sigma$, so we can calculate $\sigma/s$ for every sample and estimate how often we get ratios of different sizes.")
        .replace("{{cutoffs}}", r"For each row, we show $\sigma/s$ for the sample just beyond the simulated cutoff. Select a row to see the calculation for that sample.

{{cutoffs}}

{{ratioMath}}")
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
    let updated = show_ratios(&body);
    let updated_draft = draft.as_deref().map(show_ratios);
    let slots = crate::cms::extract_slots(&updated);
    if !updated.contains("{{ratioMath}}")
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
