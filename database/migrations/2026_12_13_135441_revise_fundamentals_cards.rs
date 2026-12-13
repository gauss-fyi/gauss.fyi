use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let previous = "See how we calculate a standard deviation and why it measures the typical distance of a set of values from their mean.";
    db::table("concepts")
        .filter(col("slug").eq("standard-deviation") & col("summary").eq(previous))
        .update(values! {
            summary: "See how to calculate a standard deviation and why it measures the typical distance of a set of values from their mean.",
            updated_at: laravel::now(),
        })
        .await?;

    let previous = "What are degrees of freedom and why do we use them in estimation?";
    db::table("concepts")
        .filter(col("slug").eq("degrees-of-freedom") & col("title").eq(previous))
        .update(values! {
            title: "What are degrees of freedom and why do we use them?",
            updated_at: laravel::now(),
        })
        .await?;

    Ok(())
}
