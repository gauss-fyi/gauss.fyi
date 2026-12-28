use laravel::db::{self, Json, Transaction, col, values};

const EXAMPLE: &str = r#"

### What if we keep averaging anyway?

The standard [Cauchy distribution](/concepts/cauchy-distribution) has a median of zero. It has neither a population mean nor a finite variance. Half its values fall between $-1$ and $1$. How often does the mean of 10,000 independent observations fall in that same range?

{{cauchy}}

The mean of any number of independent standard Cauchy observations has exactly the same distribution as a single observation. A single extreme value can still shift the average substantially. Even with 10,000 observations per sample, only about half the means fall between $-1$ and $1$.

With a skewed population of finite variance, the normal approximation may improve slowly. With the Cauchy distribution, it never improves."#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, current, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND b.block_key = 'step-5' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT finite variance step"))?;
    let Some(body) = current.strip_suffix(EXAMPLE) else {
        return Ok(());
    };
    let draft_body = draft.as_deref().map(|text| text.strip_suffix(EXAMPLE).unwrap_or(text));
    if body.contains("{{cauchy}}") || draft_body.is_some_and(|text| text.contains("{{cauchy}}")) {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body.to_owned(), draft_body: draft_body.map(str::to_owned),
            slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
