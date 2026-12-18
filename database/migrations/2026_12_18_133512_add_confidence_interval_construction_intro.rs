use laravel::db::{self, Json, Transaction, col, values};

const SECTION: &str = r#"{{normalCoverage}}

### Constructing a confidence interval

The standard deviation of the sample means in our simulation was **{{sd}}**. This gives us an estimate of the **standard error**, which is the standard deviation of the sampling distribution. In our example, we know the whole population, so we can also calculate the standard error directly. It’s **{{se}}**.

When the sampling distribution is approximately normal, we can rely on the properties of the normal distribution to make these statements.

- We expect about 68% of sample means to fall within ±{{se}} (1 SE) of the population mean, {{mean}}.
- We expect about 95% of sample means to fall within ±{{twoSE}} (2 SEs) of the population mean, {{mean}}.
- We expect about 99% of sample means to fall within ±{{outerSE}} (2.576 SEs) of the population mean, {{mean}}.

On the next page, we’ll walk through how to use a sample mean and the standard error to construct a confidence interval."#;

fn add_section(body: &str) -> String {
    body.replacen("{{normalCoverage}}", SECTION, 1)
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_section(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body, draft_body: draft.as_deref().map(add_section), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
