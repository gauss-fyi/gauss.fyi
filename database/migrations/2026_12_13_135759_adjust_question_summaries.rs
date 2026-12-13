use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for (slug, previous, summary) in [
        (
            "covariance",
            "See how covariance quantifies how two measures vary together by averaging the products of their deviations.",
            "See how covariance measures how two measures vary together by averaging the products of their deviations.",
        ),
        (
            "degrees-of-freedom",
            "See why degrees of freedom quantify how many values in a dataset are free to vary once the data are used for statistical estimation. Explore why we use degrees of freedom in variance calculations.",
            "Explore what a degree of freedom is and why it is used for statistical estimation.",
        ),
    ] {
        db::table("concepts")
            .filter(col("slug").eq(slug) & col("summary").eq(previous))
            .update(values! { summary: summary, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
