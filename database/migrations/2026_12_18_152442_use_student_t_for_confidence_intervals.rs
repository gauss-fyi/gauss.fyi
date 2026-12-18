use laravel::db::{self, Json, Transaction, col, values};

fn use_student_t(body: &str) -> String {
    body.replace(
        "the estimated standard error of the mean and the normal curve to construct",
        "the estimated standard error of the mean and Student’s $t$-distribution to construct",
    )
    .replace(
        "When the sampling distribution is approximately normal, we can use the estimated standard error to draw an approximate confidence interval around our sample mean, {{sampleMean}}.",
        r#"The middle 95% of the standard normal curve runs from about $-1.96$ to $1.96$. Because we estimated the population standard deviation from our sample, we use Student’s $t$-distribution with $n-1$ degrees of freedom to account for that extra uncertainty.

{{confidenceLevel}}

With {{df}} degrees of freedom, the critical value $t^*$ for a {{level}}% confidence interval is about **{{criticalValue}}**. We go that many estimated standard errors in each direction from our sample mean, {{sampleMean}}."#,
    )
    .replace(
        "Two standard errors on either side of our sample mean give us a little more than 95% of the area under this curve. For 95%, we need about 1.96 standard errors on each side. We call that number the critical value, $z^*$.\n\n",
        "",
    )
    .replace(
        ", provided the normal approximation works well. [See here for an example of where the normal approximation can fail.](/concepts/sampling-distribution/sample-means?n=5&indoor=1#normal-approximation)",
        ".",
    )
    .replace(
        "With small samples, our estimate of the standard error can be far enough off that these intervals miss the population mean too often. For samples from a normal population, Student’s $t$-distribution accounts for that extra uncertainty.",
        "For independent draws from a normal population, the $t$ interval gives us the stated coverage exactly. For our cats, it’s an approximation, especially with small samples. [See here for an example of where the normal approximation can fail.](/concepts/sampling-distribution/sample-means?n=5&indoor=1#normal-approximation)",
    )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = use_student_t(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(use_student_t),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
