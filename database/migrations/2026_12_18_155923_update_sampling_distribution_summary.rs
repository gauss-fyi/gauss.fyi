use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("concepts")
        .filter(col("slug").eq("sampling-distribution"))
        .update(values! {
            summary: "Learn what sampling distributions are and how they make frequentist statistical inference possible.",
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
