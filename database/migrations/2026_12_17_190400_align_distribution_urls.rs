use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    let concept_id: i64 = db::table("concepts")
        .insert_get_id(
            values! {
                slug: "student-t",
                title: "What is the t-distribution?",
                summary: "See how the tails of the t-distribution change as we increase the degrees of freedom.",
                position: 88,
                section_id: section_id,
                simulations: Json(vec!["overview"]),
                component: "Concepts/StudentT",
                tags: Json(vec!["distributions", "t-distribution"]),
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            "id",
        )
        .await?;
    let page_id: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: concept_id,
                slug: "overview",
                position: 0,
                label: "Overview",
                title: "What is the t-distribution?",
                has_draft: false,
                published_at: laravel::now(),
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            "id",
        )
        .await?;
    for (position, (label, title, body)) in STEPS.iter().copied().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page_id,
                block_key: format!("step-{}", position + 1),
                position: position as i32,
                label: label,
                title: title,
                body: body,
                slots: Json(crate::cms::extract_slots(body)),
                has_draft: false,
                created_at: laravel::now(),
                updated_at: laravel::now(),
            })
            .await?;
    }

    let now = laravel::now();
    let old = "What is the formula for the normal curve?";
    let title = "What is the formula for the normal distribution?";
    db::query!(
        "UPDATE concepts SET title = {title}, updated_at = {now}
         WHERE slug = 'normal-curve' AND title = {old}"
    )
    .update()
    .await?;
    db::query!(
        "UPDATE concept_pages p SET
            title = CASE WHEN p.title IS NULL OR p.title = {old} THEN c.title ELSE p.title END,
            draft_title = CASE WHEN p.draft_title = {old} THEN c.title ELSE p.draft_title END,
            updated_at = {now}
         FROM concepts c WHERE c.id = p.concept_id AND c.slug IN ('normal-curve', 't-distribution')
           AND p.slug = 'formula' AND (p.title IS NULL OR p.title = {old} OR p.draft_title = {old})"
    )
    .update()
    .await?;

    for (old, new) in [
        (
            "](/concepts/normal-distribution/bell-curve)",
            "](/concepts/normal-distribution)",
        ),
        (
            "](/concepts/normal-curve/formula)",
            "](/concepts/normal-distribution/formula)",
        ),
        (
            "[t-distribution](/concepts/t-distribution/formula)",
            "[t-distribution](/concepts/t-distribution)",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks SET body = replace(body, {old}, {new}),
                draft_body = replace(draft_body, {old}, {new}), updated_at = {now}
             WHERE strpos(body, {old}) > 0 OR strpos(draft_body, {old}) > 0"
        )
        .update()
        .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str)] = &[(
    "Heavier tails",
    "How does the t-distribution differ from the normal distribution?",
    r#"Student’s **t-distribution** is a symmetric, bell-shaped probability distribution. Its tails are heavier than those of the [standard normal distribution](/concepts/normal-distribution), so values far from zero are more likely.

About 5% of the standard normal distribution falls outside −1.96 to 1.96. How much of the t-distribution falls outside that same range?

{{comparison}}

As we increase the [degrees of freedom](/concepts/degrees-of-freedom/free-values), the [t curve](/concepts/t-distribution/formula) gets closer to the standard normal curve."#,
)];
