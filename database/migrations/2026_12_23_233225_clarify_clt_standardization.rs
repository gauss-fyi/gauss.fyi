use laravel::db::{self, Transaction, col, values};

fn clarify(text: &str) -> String {
    let opening = "The basic mechanics of the central limit theorem work well enough without standardizing the sample means. ";
    text.replace(&format!("{opening}For example, with large enough samples,"), "With large enough samples,")
        .replace(&format!("{opening}With large enough samples,"), "With large enough samples,")
        .replace("By standardizing, we constrain the standard deviation to be 1.", r#"Subtracting the population mean leaves the standard deviation unchanged. Dividing by the standard error then gives us

$$\operatorname{SD}(Z)=\frac{\operatorname{SD}(\bar X)}{\sigma/\sqrt n}=\frac{\sigma/\sqrt n}{\sigma/\sqrt n}=1.$$"#)
        .replace("requires postive, finite variance.", "requires positive, finite variance.")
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
    let body = clarify(&current);
    let draft_body = draft.as_deref().map(clarify);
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
