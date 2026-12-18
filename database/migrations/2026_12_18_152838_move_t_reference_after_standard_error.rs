use laravel::db::{self, Json, Transaction, col, values};

const NORMAL_SECTION: &str = r#"### The standard normal curve

The standard normal curve has a mean of 0 and a standard deviation of 1. The values on the horizontal axis are z-scores.

Because the normal distribution is a probability distribution, we can calculate the area under the curve between any two points. Here, we do it within 1, 2, and 3 standard deviations of the mean.

{{standardNormal}}

* About 68% of the normal curve's probability mass falls within 1 standard deviation of the mean.
* About 95% falls within 2 standard deviations.
* About 99.7% falls within 3 standard deviations.

"#;

const INTRO: &str = r#"### Use the standard error to calculate a confidence interval

The middle 95% of the standard normal curve runs from about $-1.96$ to $1.96$. Because we estimated the population standard deviation from our sample, we use Student’s $t$-distribution with $n-1$ degrees of freedom to account for that extra uncertainty."#;

const STUDENT_SECTION: &str = r#"### Student’s t-distribution

Because we estimated the population standard deviation from our sample, we use Student’s $t$-distribution with $n-1$ degrees of freedom to account for that extra uncertainty.

The values on the horizontal axis are $t$-scores. They tell us how many estimated standard errors the sample mean is above or below the population mean.

{{studentReference}}

With {{df}} degrees of freedom, **{{withinTwo}}** of the area under the curve falls between $-2$ and $2$.

But what if we want exactly {{level}}% of the area under the curve?

### Use the standard error to calculate a confidence interval"#;

fn move_reference(body: &str) -> String {
    if !body.contains(INTRO) {
        return body.to_owned();
    }
    body.replace(NORMAL_SECTION, "").replace(INTRO, STUDENT_SECTION)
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
    let body = move_reference(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(move_reference),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
