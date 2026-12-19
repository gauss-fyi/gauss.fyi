use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = {OVERVIEW}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'student-t' AND p.slug = 'overview'
         AND b.block_key = 'step-1' AND NOT b.has_draft AND NOT p.has_draft
         AND b.body LIKE 'Student’s **t-distribution** is a symmetric,%'"
    )
    .update()
    .await?;

    let Some(id) = db::table("concepts")
        .filter(col("slug").eq("why-t"))
        .value::<i64>("id")
        .await?
    else {
        return Ok(());
    };
    let title = "Why do we use the t-distribution instead of the normal distribution?";
    db::table("concepts").filter(col("id").eq(id)).update(values! {
        title: title, summary: "See how estimating the standard error affects the width and coverage of confidence intervals.",
        simulations: Json(vec!["cat-whiskers", "sampling-error"]), updated_at: &now,
    }).await?;
    // Keep the earlier school experiment and its editable blocks at their original URL.
    db::table("concept_pages")
        .filter(col("concept_id").eq(id) & col("slug").eq("sampling-error"))
        .update(values! {position: 1})
        .await?;
    let page_id: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: id, slug: "cat-whiskers", label: "Cat whiskers", title: title,
                position: 0, has_draft: false, published_at: &now, created_at: &now, updated_at: &now,
            },
            "id",
        )
        .await?;
    for (i, &(label, heading, body)) in STEPS.iter().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page_id, block_key: format!("step-{}", i+1), position: i as i32,
                label: label, title: heading, body: body, slots: Json(crate::cms::extract_slots(body)),
                has_draft: false, created_at: &now, updated_at: &now,
            })
            .await?;
    }
    db::query!(
        "UPDATE concepts SET position = CASE slug WHEN 'student-t' THEN 9 ELSE 88 END
         WHERE (slug = 'student-t' AND position = 88) OR (slug = 't-distribution' AND position = 9)"
    )
    .update()
    .await?;
    Ok(())
}

const OVERVIEW: &str = r#"Student’s **t-distribution** is a symmetric, bell-shaped probability distribution centered at zero. Its tails are heavier than those of the [standard normal distribution](/concepts/normal-distribution). That means values far from zero are more likely.

We use the t-distribution when we estimate the standard error of a sample mean from the sample itself. With a small sample, that estimate can be far from the true value.

{{comparison}}

### Degrees of freedom

The shape of the t-distribution depends on its [degrees of freedom](/concepts/degrees-of-freedom/free-values). For a single sample mean, we have $n-1$ degrees of freedom. A sample of 5 observations gives us 4 degrees of freedom.

As the degrees of freedom increase, the t-distribution approaches the standard normal distribution.

[Why do we use the t-distribution instead of the normal distribution?](/concepts/why-t)"#;

const STEPS: &[(&str, &str, &str)] = &[
    (
        "From z to t",
        "Estimating the standard error changes the distribution",
        r#"{{cat}}

In our simulated village, we measure one whisker per cat. Whisker lengths follow a [normal distribution](/concepts/normal-distribution) with a mean of **{{mean}}** and a standard deviation of **{{sd}}**.

We draw 10,000 independent random samples of {{size}} cats each. For each sample, we calculate how many standard errors the sample mean is from the population mean.

If we know the population standard deviation $\sigma$, we can calculate $z$. If we estimate it with the sample standard deviation $s$, we calculate $t$ instead.

{{scores}}

Both calculations use the same sample mean. The difference is in the denominator. When $s$ is smaller than $\sigma$, we divide by a smaller number and get a $t$ farther from zero than $z$.

Across many samples, we get more extreme values in both directions for $t$ than for $z$. These are the heavier tails of the [t-distribution](/concepts/t-distribution)."#,
    ),
    (
        "Confidence intervals",
        "The choice of critical value affects coverage",
        r#"We’ll use the same 10,000 samples to construct [95% confidence intervals](/concepts/confidence-intervals). We check how often each method produces an interval that contains the population mean of **{{mean}}**.

Both methods use the estimated standard error $s/\sqrt n$. Only the **critical value** (the multiplier that sets the margin of error in standard errors) changes.

$$\bar x \pm \text{critical value}\times\frac{s}{\sqrt n}$$

{{intervals}}

The larger critical value from the t-distribution gives us wider intervals. For independent samples from a normal population, 95% of these intervals contain the population mean in the long run.

With larger samples, we estimate the standard error more precisely. The two critical values get closer together and so do the coverage rates."#,
    ),
];
