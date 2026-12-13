use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let previous = "See how to calculate a standard deviation and why it measures the typical distance of a set of values from their mean.";
    db::table("concepts")
        .filter(col("slug").eq("standard-deviation") & col("summary").eq(previous))
        .update(values! {
            summary: "See how to calculate a standard deviation and learn what it measures.",
            updated_at: laravel::now(),
        })
        .await?;

    Ok(())
}
