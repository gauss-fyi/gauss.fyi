use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    let concept_id: i64 = db::table("concepts").insert_get_id(values! {
        slug: "normal-distribution",
        title: "What is a normal distribution?",
        summary: "Change the mean and standard deviation, then shade part of the bell curve to find a probability.",
        position: 89,
        section_id: section_id,
        simulations: Json(vec!["bell-curve"]),
        component: "Concepts/NormalDistribution",
        tags: Json(vec!["distributions", "normal-distribution"]),
        created_at: laravel::now(),
        updated_at: laravel::now(),
    }, "id").await?;
    let page_id: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: concept_id,
                slug: "bell-curve",
                position: 0,
                label: "Bell curve",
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
    Ok(())
}

const STEPS: &[(&str, &str, &str)] = &[(
    "The bell curve",
    "The bell curve",
    r#"A **normal distribution** is a continuous probability distribution with a symmetric, bell-shaped curve. Its mean, median, and mode all lie at the center.

The **mean** determines where the curve is centered. The **standard deviation** determines how spread out the values are. Together, these two numbers determine the [entire curve](/concepts/normal-curve/formula).

{{curve}}

### Area under the curve represents probability

The total area under the curve is 1. The shaded area gives us the probability that a randomly drawn value falls between the two endpoints.

For any normal distribution, about 68% of values fall within one standard deviation of the mean, 95% within two, and 99.7% within three."#,
)];
