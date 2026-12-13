use laravel::db::{self, Transaction, col, values};

const SUMMARIES: &[(&str, &str, &str)] = &[
    (
        "normal-distributions-in-nature",
        "Small random differences that add up over time produce normal curves, shown in three simulations.",
        "See how small random differences add up to produce normal distributions in genetics, measurement error, and diffusion.",
    ),
    (
        "sampling-distributions",
        "Means of random samples follow a near-normal distribution even when the population is far from normal.",
        "See how the distribution of sample means approaches a normal distribution as sample size increases.",
    ),
    (
        "interaction-effects",
        "When two independent variables interact, the slope of one depends on the value of the other.",
        "See how the relationship between two variables can depend on the value of a third. Explore an example using blood pressure, age, and sex.",
    ),
    (
        "logit",
        "A logit is the log of the odds, the scale on which logistic regression is a straight line.",
        "See how we convert probabilities to log-odds and why we use this transformation in logistic regression.",
    ),
    (
        "odds-ratio-collapsibility",
        "Odds ratios within subgroups differ from the pooled odds ratio even without confounding.",
        "See how an odds ratio can change when we combine subgroups, even in the absence of confounding.",
    ),
    (
        "marginalization",
        "Marginalizing averages over a variable instead of holding it constant.",
        "See how we average individual predictions from a regression model to estimate probabilities and treatment effects for a population.",
    ),
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for &(slug, previous, summary) in SUMMARIES {
        db::table("concepts")
            .filter(col("slug").eq(slug) & col("summary").eq(previous))
            .update(values! { summary: summary, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
