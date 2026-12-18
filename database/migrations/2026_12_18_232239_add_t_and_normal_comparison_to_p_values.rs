use laravel::db::{self, Transaction, col, values};

const COMPARISON: &str = r#"In many common statistical tests, like testing a sample mean or a coefficient in a linear regression, we use the $t$-distribution. Other tests, like those commonly used in logistic regression, rely on the standard normal distribution.

As the degrees of freedom increase, the $t$-distribution approaches the standard normal distribution, so the difference is usually negligible with large samples."#;

fn add_comparison(body: &str) -> String {
    if body.contains(COMPARISON) {
        return body.to_owned();
    }
    let heading = "### Calculate and interpret the p-value";
    if body.contains(heading) {
        body.replacen(heading, &format!("{heading}\n\n{COMPARISON}"), 1)
    } else {
        body.replacen("{{tails}}", &format!("{COMPARISON}\n\n{{{{tails}}}}"), 1)
    }
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_comparison(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body,
            draft_body: draft.as_deref().map(add_comparison),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
