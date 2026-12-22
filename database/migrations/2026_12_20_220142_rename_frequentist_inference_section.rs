use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("sections")
        .filter(col("slug").eq("frequentist-statistics"))
        .update(values! {
            title: "Basics of Frequentist Statistical Inference",
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
