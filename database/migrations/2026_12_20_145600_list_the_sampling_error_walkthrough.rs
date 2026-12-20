use laravel::db::{self, Json, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let tags = Json(vec!["inference", "t-distribution"]);
    db::query!(
        "UPDATE concepts SET position = 10, tags = {tags}, updated_at = {now}
         WHERE slug = 'why-t-draft' AND position = 99 AND tags::jsonb = '[\"t-distribution\"]'::jsonb"
    )
    .update()
    .await?;
    db::query!("UPDATE concepts SET position = 99, updated_at = {now} WHERE slug = 'why-t' AND position = 10")
        .update()
        .await?;
    let new = "(/concepts/why-t-draft/sampling-error)";
    for old in ["(/concepts/why-t)", "(/concepts/why-t/sampling-error)"] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug IN ('student-t', 't-distribution')
             AND NOT b.has_draft AND NOT p.has_draft AND strpos(b.body, {old}) > 0"
        )
        .update()
        .await?;
    }
    Ok(())
}
