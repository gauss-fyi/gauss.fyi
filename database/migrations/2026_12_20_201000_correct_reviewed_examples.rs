use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE concepts SET summary = 'Explore why we use the t-distribution for statistical inference from samples.', updated_at = {now}
         WHERE slug = 'why-t-draft' AND summary = 'See how estimating the standard error affects how often we draw the wrong conclusion.'"
    )
    .update()
    .await?;

    let interview = "https://www.birmingham.ac.uk/news-archive/2013/the-secret-life-of-the-cat";
    let tracking = format!(
        "In [The Secret Life of the Cat]({interview}), researchers fitted 50 cats in an English village with GPS collars."
    );
    let nova = "This example is inspired by [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc).";
    for (concept, page, key, old, new) in [
        (
            "sampling-distribution",
            "sample-means",
            "step-1",
            "https://www.youtube.com/watch?v=boNpCtHgM8c",
            interview,
        ),
        ("confidence-intervals", "mean", "step-1", nova, tracking.as_str()),
        ("p-values", "null-hypothesis", "step-1", nova, tracking.as_str()),
        (
            "why-t-draft",
            "sampling-error",
            "step-1",
            "The example is based upon [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc).",
            tracking.as_str(),
        ),
        (
            "why-t-draft",
            "sampling-error",
            "step-1",
            "cats and estimate the population standard deviation with the sample standard deviation $s$. In the real world, we do not know either the sample mean or standard deviation and have to estimate it, so we use the same estimated standard error",
            "cats. In practice, we usually don’t know the population standard deviation, so we estimate it with the sample standard deviation $s$. We use the same estimated standard error",
        ),
        (
            "sampling-distribution",
            "sample-means",
            "step-quantifying-uncertainty",
            "Step 5: Estimate the proportion of sample means within each range",
            "Step 5: Find the area under the fitted normal curve within each range",
        ),
        (
            "covariance",
            "paired-data",
            "step-3",
            "Each point has a distance, or deviation, from the mean on each measure, either positive or negative.",
            "Each point has a deviation from the mean on each measure. A deviation can be positive, negative or zero.",
        ),
        (
            "covariance",
            "paired-data",
            "step-3",
            "Points in the opposite quadrants disagree.",
            "Points in the other two quadrants disagree. A point on either mean line counts as neither.",
        ),
        (
            "normal-distributions-in-nature",
            "genetics",
            "step-7",
            "women in South Korea became on average about 20 cm taller",
            "women in South Korea became on average about 20.2 cm taller",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
                 draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = {concept} AND p.slug = {page}
               AND b.block_key = {key}
               AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
