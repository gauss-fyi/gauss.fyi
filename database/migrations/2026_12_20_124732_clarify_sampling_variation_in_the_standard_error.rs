use laravel::db::{self, Transaction, col, values};

fn clarify(body: &str) -> String {
    body.replace(
        "However, even after making this bias correction, we still have a problem.",
        r"This correction makes $s^2$ an unbiased estimate of $\sigma^2$, though $s$ itself still runs slightly low on average.",
    )
    .replace(
        "Suppose we underestimate the standard error by 50%. Our test statistic doubles in magnitude. If we overestimate the standard error by 50%, however, our test statistic decreases in magnitude by only a third.",
        "Suppose we underestimate the standard error by 50%. We divide by $0.5$ times the true standard error, so our test statistic doubles in magnitude. If we overestimate it by 50%, we divide by $1.5$ times the true standard error, so our test statistic decreases in magnitude by only a third.",
    )
    .replace(
        " Consequently, we observe **extreme test statistics** more often than the standard normal distribution predicts.",
        "\n\nThe figure holds the sample mean fixed. Across repeated samples, both the sample mean and the estimated standard error vary. A small denominator can turn even a modest difference between the sample mean and the hypothesized mean into a large test statistic. When we account for how often each estimate of the standard error occurs, we get more **extreme test statistics** than the standard normal distribution predicts.",
    )
    .replace(r"hypothesized mean $\mu_0. The resulting", r"hypothesized mean $\mu_0$. The resulting")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = clarify(&body);
    let updated_draft = draft.as_deref().map(clarify);
    if updated == body && updated_draft == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
