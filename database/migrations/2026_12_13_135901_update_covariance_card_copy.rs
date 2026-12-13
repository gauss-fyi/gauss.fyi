use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let previous =
        "See how covariance measures how two measures vary together by averaging the products of their deviations.";
    db::table("concepts")
        .filter(col("slug").eq("covariance") & col("summary").eq(previous))
        .update(values! {
            summary: "See how covariance is calculated and how it measures how two variables change together.",
            updated_at: laravel::now(),
        })
        .await?;

    Ok(())
}
