use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let prefix = r#"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

"#;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = substr(body, length({prefix}) + 1), updated_at = {now}
         WHERE block_key IN ('step-4', 'step-5') AND NOT has_draft
           AND starts_with(body, {prefix})
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p
               JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
           )"
    )
    .update()
    .await?;
    Ok(())
}
