use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = "Let’s take the formula apart. We subtract the mean from $x$ and divide the difference by the standard deviation. The result";
    let after = r#"Here is the whole normal equation again.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

This section should look familiar.

$$x-\mu$$

This is how we calculate residuals in samples. We subtract the sample mean $\bar{x}$ from each value $x$. Here we subtract the population mean $\mu$ instead.

Now we divide that difference by the standard deviation $\sigma$.

$$z=\frac{x-\mu}{\sigma}$$

The result"#;
    let pattern = format!("{before}%");
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-3' AND body LIKE {pattern} AND concept_page_id IN (
             SELECT p.id FROM concept_pages p
             JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
         )"
    )
    .update()
    .await?;
    Ok(())
}
