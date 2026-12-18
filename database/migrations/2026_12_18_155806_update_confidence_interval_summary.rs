use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("concepts")
        .filter(col("slug").eq("confidence-intervals"))
        .update(values! {
            summary: "Learn how the sampling distribution is used to construct confidence intervals.",
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
