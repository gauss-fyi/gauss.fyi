use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("concepts")
        .filter(col("slug").eq("normal-distribution"))
        .update(values! {
            summary: "A brief explanation of the normal distribution and its properties.",
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
