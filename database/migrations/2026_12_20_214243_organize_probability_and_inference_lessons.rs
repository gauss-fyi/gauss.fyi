use laravel::db::{self, Json, Transaction, col, values};

const CLT: &str = r#"In our [sampling distribution example](/concepts/sampling-distribution/sample-means?n=2&indoor=1#normal-approximation), 60% of the cats in one village stay indoors. How can we get a bell-shaped distribution of sample means when so many cats travel no distance at all?

{{population}}

We draw a random sample of cats with replacement and calculate the mean distance they travel outdoors each day. Then we repeat the process. With two cats per sample, the probability that both stay indoors is $0.6 \times 0.6 = 0.36$. So we expect 36% of these samples to have a mean of zero.

To compare shapes across sample sizes, we measure how many standard errors each sample mean lies above or below the population mean. We compare these standardized means with the [standard normal distribution](/concepts/normal-distribution).

Leave the sample size at 2 and increase the number of samples to 10,000. Then increase the sample size. What happens to the spike on the left?

{{experiment}}

Drawing more samples improves our estimate of the same sampling distribution. Increasing the **sample size** changes the distribution itself. With 20 cats per sample, the probability that all of them stay indoors is less than 0.01%.

### The central limit theorem

For independent observations drawn from the same distribution with mean $\mu$ and finite, positive variance $\sigma^2$, the distribution of the **standardized sample mean** approaches the standard normal distribution as the sample size $n$ increases.

$$Z = \frac{\bar X - \mu}{\sigma / \sqrt{n}}$$

Equivalently, for large enough samples we can approximate the sampling distribution of the mean with a normal distribution centered at $\mu$ with standard deviation $\sigma/\sqrt{n}$. How large a sample we need depends on the shape of the population distribution and the accuracy required."#;

// Slug, step heading, and card summary.
const DISTRIBUTIONS: &[(&str, &str, &str)] = &[
    (
        "binomial",
        "How many seeds will sprout?",
        "See how the probability of sprouting affects the number of seeds that sprout.",
    ),
    (
        "geometric",
        "Which pot will have the first sprout?",
        "Count how many pots we check up to and including the first one with a sprout.",
    ),
    (
        "poisson",
        "How many calls will we receive in an hour?",
        "See how the average call rate affects the number of calls we might receive in an hour.",
    ),
    (
        "beta",
        "How likely is a seed to sprout?",
        "Use the beta distribution to describe uncertainty about the probability that a seed will sprout.",
    ),
    (
        "gamma",
        "How long do we wait for customers?",
        "See how long a shopkeeper might wait for the next three customers.",
    ),
    (
        "chi-square",
        "How far are our measurements from the true value?",
        "See what happens when we square independent standard normal variables and add them up.",
    ),
    (
        "weibull",
        "How long will a light bulb last?",
        "Explore how the risk of failure can change over the lifetime of a light bulb.",
    ),
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (slug, title, position) in [
        ("fundamentals", "Descriptive Statistics", 0),
        ("least-squares-regression", "Least squares regression", 4),
        ("logistic-regression", "Logistic regression", 5),
    ] {
        db::table("sections")
            .filter(col("slug").eq(slug))
            .update(values! {title: title, position: position, updated_at: &now})
            .await?;
    }
    for (slug, title, position) in [
        ("probability-distributions", "Probability Distributions", 1),
        ("frequentist-statistics", "Foundational Frequentist Statistics", 2),
        ("bayesian-statistics", "Bayesian Statistics", 3),
    ] {
        db::table("sections")
            .insert(values! {
                slug: slug, title: title, position: position, created_at: &now, updated_at: &now,
            })
            .await?;
    }
    for &(kind, heading, summary) in DISTRIBUTIONS {
        let slug = format!("{kind}-distribution");
        let title = format!(
            "What is the {} distribution?",
            if kind == "weibull" {
                "Weibull"
            } else if kind == "poisson" {
                "Poisson"
            } else {
                kind
            }
        );
        let category = if matches!(kind, "binomial" | "geometric" | "poisson") {
            "discrete"
        } else {
            "continuous"
        };
        let id: i64 = db::table("concepts")
            .insert_get_id(
                values! {
                    slug: slug, title: &title, summary: summary, position: 0, simulations: Json(["overview"]),
                    component: "Concepts/Distribution", level: "Beginner", tags: Json(["distributions", category]),
                    created_at: &now, updated_at: &now,
                },
                "id",
            )
            .await?;
        let page: i64 = db::table("concept_pages")
            .insert_get_id(
                values! {
                    concept_id: id, slug: "overview", label: "Overview", title: &title, position: 0,
                    has_draft: false, published_at: &now, created_at: &now, updated_at: &now,
                },
                "id",
            )
            .await?;
        db::table("content_blocks").insert(values! {
            concept_page_id: page, block_key: "step-1", position: 0, label: "Overview", title: heading,
            body: "{{distribution}}", slots: Json(["distribution"]), has_draft: false, created_at: &now, updated_at: &now,
        }).await?;
    }

    // Keep the flat navigation in the same order as the cards.
    let mut position = 3;
    for (section, slugs) in [
        (
            "probability-distributions",
            &[
                "normal-distribution",
                "normal-curve",
                "normal-distributions-in-nature",
                "student-t",
                "binomial-distribution",
                "geometric-distribution",
                "poisson-distribution",
                "beta-distribution",
                "gamma-distribution",
                "chi-square-distribution",
                "weibull-distribution",
            ][..],
        ),
        (
            "frequentist-statistics",
            &[
                "degrees-of-freedom",
                "sampling-distribution",
                "central-limit-theorem",
                "confidence-intervals",
                "p-values",
                "why-t-draft",
            ][..],
        ),
        ("bayesian-statistics", &["bayes-rule"][..]),
        (
            "least-squares-regression",
            &["linear-regression", "interaction-effects"][..],
        ),
        (
            "logistic-regression",
            &["logit", "odds-ratio-collapsibility", "marginalization"][..],
        ),
    ] {
        let section_id: Option<i64> = db::table("sections")
            .filter(col("slug").eq(section))
            .value("id")
            .await?;
        for &slug in slugs {
            db::table("concepts")
                .filter(col("slug").eq(slug))
                .update(values! {
                    section_id: section_id, position: position, updated_at: &now,
                })
                .await?;
            position += 1;
        }
    }

    db::table("concepts").filter(col("slug").eq("central-limit-theorem")).update(values! {
        component: "Concepts/CentralLimit", summary: "See why sample means can follow an approximately normal distribution even when the population is skewed.", updated_at: &now,
    }).await?;
    db::query!(
        "UPDATE concept_pages p SET label = 'Sample means', updated_at = {now}
        FROM concepts c WHERE p.concept_id = c.id AND c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'"
    )
    .update()
    .await?;
    db::query!(
        "DELETE FROM content_blocks b USING concept_pages p, concepts c
        WHERE b.concept_page_id = p.id AND p.concept_id = c.id AND c.slug = 'central-limit-theorem'
        AND b.block_key IN ('step-2', 'step-3') AND b.body = '' AND NOT b.has_draft"
    )
    .delete()
    .await?;
    let slots = Json(crate::cms::extract_slots(CLT));
    db::query!(
        "UPDATE content_blocks b SET body = {CLT}, slots = {slots}, label = 'Sample means',
        title = 'What happens as the sample size increases?', updated_at = {now}
        FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
        WHERE b.concept_page_id = p.id AND c.slug = 'central-limit-theorem'
        AND b.block_key = 'step-1' AND b.body = '' AND NOT b.has_draft"
    )
    .update()
    .await?;
    Ok(())
}
