use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    db::query!("UPDATE concepts SET position = position + 1 WHERE position BETWEEN 2 AND 14")
        .update()
        .await?;
    let concept_id: i64 = db::table("concepts")
        .insert_get_id(
            values! {
                slug: "correlation",
                title: "What is correlation?",
                summary: "See how moving points changes Pearson’s correlation and how a clear pattern can have a correlation of zero.",
                position: 2,
                section_id: section_id,
                simulations: Json(vec!["pearson"]),
                component: "Concepts/Correlation",
                tags: Json(vec!["descriptive-statistics", "regression"]),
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
                slug: "pearson",
                position: 0,
                label: "Pearson correlation",
                title: "What is correlation?",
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

const STEPS: &[(&str, &str, &str)] = &[
    (
        "Direction and strength",
        "What does correlation tell us?",
        r#"Pearson’s **correlation coefficient** $r$ measures the direction and strength of a **linear relationship** between two variables. We made up nine pairs of measurements, each with a weight and hours of sleep per day.

{{plot}}

When sleep time tends to increase with weight, $r$ is positive. When it tends to decrease, $r$ is negative. The closer $r$ is to $1$ or $-1$, the more closely the points follow a straight line. At either limit, the points lie exactly on the line."#,
    ),
    (
        "From covariance to r",
        "Correlation stays between −1 and 1",
        r#"If we switch from pounds to kilograms, the [covariance](/concepts/covariance/paired-data#covariance-to-correlation) changes. The relationship stays the same. To get a unitless measure, we divide the covariance by the product of the two [standard deviations](/concepts/standard-deviation/spread).

$$r=\frac{\operatorname{Cov}(x,y)}{\operatorname{SD}(x)\operatorname{SD}(y)}$$

{{calculation}}

{{plot}}

We get the same result if we convert both variables to z-scores, multiply the two z-scores in each pair and average the products. A z-score tells us how many standard deviations a value lies above or below its mean. The average is largest when the two z-scores in every pair are equal ($r=1$) and smallest when they’re exact opposites ($r=-1$).

:::details Proof that r stays between −1 and 1

We use the whole set of nine observations as our population, so the average squared z-score for each variable is $1$. If we square the difference between the two z-scores in each pair and take the average, we get

$$\operatorname{mean}[(z_x-z_y)^2]=1-2r+1=2-2r.$$

A square can’t be negative, so $2-2r\geq 0$ and $r\leq 1$. Squaring the sum of each pair and taking the average gives $2+2r\geq 0$, so $r\geq -1$.

:::"#,
    ),
    (
        "Zero correlation",
        "Two variables can be related when r is zero",
        r#"We can pair the same nine weights with the same nine sleep times in two ways. Both give $r=0$.

{{plot}}

In the U-shaped example, sleep time falls as weight increases, then rises again. The two trends cancel in the calculation of $r$. The two variables have a strong relationship even though their linear correlation is zero."#,
    ),
];
