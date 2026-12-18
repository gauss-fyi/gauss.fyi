use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("concepts")
        .filter(col("slug").eq("correlation"))
        .update(values! {
            summary: "Learn about statistical correlation and explore different ways of measuring it.",
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
