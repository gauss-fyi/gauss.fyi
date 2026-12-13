use laravel::db::{self, Transaction, col, values};

const SUMMARIES: &[(&str, &str, &str)] = &[
    (
        "standard-deviation",
        "A standard deviation measures the typical distance of a set of values from their mean.",
        "See how we calculate a standard deviation and why it measures the typical distance of a set of values from their mean.",
    ),
    (
        "covariance",
        "Covariance quantifies how two measures vary together by averaging the products of their deviations.",
        "See how covariance quantifies the tendency of two measures to rise and fall together or move in opposite directions.",
    ),
    (
        "degrees-of-freedom",
        "How many values are free to vary once something has been estimated from them.",
        "See how many deviations are free to vary once we estimate the mean. Explore why we divide by the remaining degrees of freedom to calculate sample variance.",
    ),
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for &(slug, previous, summary) in SUMMARIES {
        db::table("concepts")
            .filter(col("slug").eq(slug) & col("summary").eq(previous))
            .update(values! { summary: summary, updated_at: laravel::now() })
            .await?;
    }

    db::table("concepts")
        .filter(col("slug").eq("degrees-of-freedom") & col("title").eq("What are degrees of freedom?"))
        .update(values! {
            title: "What are degrees of freedom and why do we use them in estimation?",
            updated_at: laravel::now(),
        })
        .await?;

    Ok(())
}
