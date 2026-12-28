use laravel::db::{self, Transaction, col, values};

fn more_means(text: &str) -> String {
    text.replace("Below, we draw 100,000 independent samples from a population uniformly distributed between 0 and 100.", "Below, we simulate 2,000,000 independent sample means from a population uniformly distributed between 0 and 100.")
        .replace("the same 100,000 sample means", "the same 2,000,000 sample means")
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
    let body = more_means(&current);
    let draft_body = draft.as_deref().map(more_means);
    if body == current && draft_body == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
