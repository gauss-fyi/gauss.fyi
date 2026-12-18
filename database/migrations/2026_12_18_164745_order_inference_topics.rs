use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::query!(
        "UPDATE concepts SET position = CASE slug
            WHEN 'normal-distribution' THEN 4
            WHEN 'sampling-distribution' THEN 5
            WHEN 'confidence-intervals' THEN 6
            WHEN 'p-values' THEN 7
            ELSE position + 2 END
         WHERE position BETWEEN 4 AND 15 OR slug IN ('confidence-intervals', 'p-values')"
    )
    .update()
    .await?;
    Ok(())
}
