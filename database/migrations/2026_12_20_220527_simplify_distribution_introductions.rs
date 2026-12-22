use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (slug, heading, summary) in [
        (
            "binomial-distribution",
            "The number of successes in a fixed number of trials",
            "See how the number of trials and the probability of success affect the binomial distribution.",
        ),
        (
            "geometric-distribution",
            "The number of trials until the first success",
            "Learn how the geometric distribution describes the number of trials it takes to observe the first success.",
        ),
        (
            "poisson-distribution",
            "The number of events in a fixed interval",
            "See how the Poisson distribution describes the number of events in a fixed interval.",
        ),
        (
            "beta-distribution",
            "Probabilities and proportions",
            "Explore how the two shape parameters of the beta distribution determine where probability is concentrated between 0 and 1.",
        ),
        (
            "gamma-distribution",
            "Shape and scale",
            "See how the shape and scale parameters affect the gamma distribution.",
        ),
        (
            "chi-square-distribution",
            "The sum of squared standard normal variables",
            "See how the chi-square distribution changes with the number of degrees of freedom.",
        ),
        (
            "weibull-distribution",
            "Time until an event occurs",
            "Learn how the Weibull distribution models the time until an event occurs.",
        ),
    ] {
        db::table("concepts")
            .filter(col("slug").eq(slug))
            .update(values! { summary: summary, updated_at: &now })
            .await?;
        db::query!(
            "UPDATE content_blocks b SET title = {heading}, updated_at = {now}
             FROM concept_pages p JOIN concepts c ON p.concept_id = c.id
             WHERE b.concept_page_id = p.id AND c.slug = {slug}
             AND p.slug = 'overview' AND b.block_key = 'step-1' AND NOT b.has_draft"
        )
        .update()
        .await?;
    }
    Ok(())
}
