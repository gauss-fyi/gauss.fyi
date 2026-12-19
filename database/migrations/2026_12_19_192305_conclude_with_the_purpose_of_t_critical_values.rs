use laravel::db::{self, Json, Transaction, col, values};

const OLD_END: &str = r"### Larger samples give more precise estimates of the variance

With larger samples, $s$ tends to be closer to $\sigma$. We can move the critical values closer to zero and keep the same significance level.

The t-distribution accounts for sampling error in our estimate of the population variance. The probability in the tails is a **weighted average** across all possible values of $\sigma/s$. Errors that occur more often count more. That’s how we get the rejection rate we chose when the null hypothesis is true.";

const EXPLANATION: &str = r"For any given cutoff, how often we reject a true null hypothesis depends on how much we underestimate or overestimate the standard error. The overall rejection rate is a **weighted average** of those rates. Errors that occur more often count more.

With larger samples, $s$ tends to be closer to $\sigma$. We can move the critical values closer to zero and keep the same significance level.";

const CONCLUSION: &str = "The t-distribution adjusts the critical values to account for the uncertainty in our estimate of the standard error. In this example, that brings the probability of rejecting a true null hypothesis back to **{{rate}}**, the significance level we chose.";

fn move_explanation(body: &str) -> String {
    let Some(text) = body.strip_suffix(OLD_END) else {
        return body.to_owned();
    };
    let Some((intro, example)) = text.split_once("\n\n") else {
        return body.to_owned();
    };
    format!("{intro}\n\n{EXPLANATION}\n\n{example}{CONCLUSION}")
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
    let updated = move_explanation(&body);
    let updated_draft = draft.as_deref().map(move_explanation);
    let slots = crate::cms::extract_slots(&updated);
    if !updated.contains("{{rate}}")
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
