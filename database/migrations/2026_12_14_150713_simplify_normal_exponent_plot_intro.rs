use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let before = r#"Now, $-z^2/2$ may not look like much, but look what happens when we plot it.

{{shape}}

Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider."#;
    let after = r#"Look what happens when we plot $-z^2/2$.

{{shape}}"#;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(body, {before}, {after}), updated_at = {now}
         WHERE block_key = 'step-4' AND NOT has_draft AND strpos(body, {before}) > 0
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
