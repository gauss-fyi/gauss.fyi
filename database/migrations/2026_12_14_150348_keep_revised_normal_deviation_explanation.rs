use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = r#"When we calculate deviations in service of calculating a standard deviation, we subtract the mean $\mu$ from each value $x$.

We also square the difference, just as we do when we calculate a standard deviation. This explains the normal curve’s symmetry. Two points equally far from the mean, say 2 below it and 2 above it, have the same height on the curve.

You may also notice that we divide by $2\sigma^2$."#;
    let after = r#"This resembles how we calculate deviations in service of calculating a standard deviation, where we subtract the mean $\mu$ from each value $x$ and square the result.

You may also notice that in the normal function we divide by $2\sigma^2$."#;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-3' AND NOT has_draft AND strpos(body, {before}) > 0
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
