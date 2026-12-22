use laravel::db::{self, Json, Transaction, values};

const TITLE: &str = "What is the Cauchy distribution?";

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let (section, position) =
        db::query!("SELECT section_id, position FROM concepts WHERE slug = 'weibull-distribution'")
            .select_one_as::<(i64, i32)>()
            .await?
            .ok_or_else(|| std::io::Error::other("Missing Weibull distribution lesson"))?;
    let id: i64 = db::table("concepts")
        .insert_get_id(
            values! {
                slug: "cauchy-distribution", title: TITLE,
                summary: "See why the Cauchy distribution has a median but no mean, and what happens when we average observations from it.",
                section_id: section, position: position + 1, simulations: Json(["overview"]),
                component: "Concepts/Distribution", level: "Beginner", tags: Json(["distributions", "continuous"]),
                created_at: &now, updated_at: &now,
            },
            "id",
        ).await?;
    let page: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: id, slug: "overview", label: "Overview", title: TITLE, position: 0,
                has_draft: false, published_at: &now, created_at: &now, updated_at: &now,
            },
            "id",
        )
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-1", position: 0, label: "Overview",
            title: "Location and scale", body: "{{distribution}}", slots: Json(["distribution"]),
            has_draft: false, created_at: &now, updated_at: &now,
        })
        .await?;
    db::query!(
        "UPDATE content_blocks b SET body = REPLACE(b.body, '**Cauchy distribution**', '[Cauchy distribution](/concepts/cauchy-distribution)'), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON p.concept_id = c.id
         WHERE b.concept_page_id = p.id AND c.slug = 'when-the-clt-fails'
           AND b.block_key = 'step-2' AND NOT b.has_draft AND b.body LIKE '%**Cauchy distribution**%'"
    ).update().await?;
    Ok(())
}
