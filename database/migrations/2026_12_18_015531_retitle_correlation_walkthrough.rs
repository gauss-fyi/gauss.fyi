use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = "What is correlation?";
    let title = "What is correlation and how is it measured?";
    let now = laravel::now();

    db::query!(
        "UPDATE concepts SET title = {title}, updated_at = {now}
         WHERE slug = 'correlation' AND title = {old}"
    )
    .update()
    .await?;

    db::query!(
        "UPDATE concept_pages p SET title = {title}, updated_at = {now}
         FROM concepts c WHERE c.id = p.concept_id AND c.slug = 'correlation'
           AND p.slug = 'pearson' AND p.title = {old}"
    )
    .update()
    .await?;
    Ok(())
}
