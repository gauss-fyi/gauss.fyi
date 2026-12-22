use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .update(values! { title: "Statistics Basics", updated_at: &now })
        .await?;

    db::query!(
        "UPDATE sections SET position = CASE slug
            WHEN 'probability-distributions' THEN 5
            ELSE position - 1 END, updated_at = {now}
         WHERE position BETWEEN 1 AND 5"
    )
    .update()
    .await?;

    // The flat topics menu follows the cards. Retired lessons keep their positions above 25.
    db::query!(
        "WITH ordered AS (
            SELECT c.id, ROW_NUMBER() OVER (ORDER BY s.position, c.position, c.id) - 1 AS position
            FROM concepts c JOIN sections s ON s.id = c.section_id
            WHERE c.position BETWEEN 0 AND 25
         )
         UPDATE concepts c SET position = ordered.position, updated_at = {now}
         FROM ordered WHERE c.id = ordered.id AND c.position <> ordered.position"
    )
    .update()
    .await?;
    Ok(())
}
