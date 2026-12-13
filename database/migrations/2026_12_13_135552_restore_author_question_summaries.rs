use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for (slug, previous, summary) in [
        (
            "covariance",
            "See how covariance quantifies the tendency of two measures to rise and fall together or move in opposite directions.",
            "See how covariance quantifies how two measures vary together by averaging the products of their deviations.",
        ),
        (
            "degrees-of-freedom",
            "See how many deviations are free to vary once we estimate the mean. Explore why we divide by the remaining degrees of freedom to calculate sample variance.",
            "See why degrees of freedom quantify how many values in a dataset are free to vary once the data are used for statistical estimation. Explore why we use degrees of freedom in variance calculations.",
        ),
    ] {
        db::table("concepts")
            .filter(col("slug").eq(slug) & col("summary").eq(previous))
            .update(values! { summary: summary, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
