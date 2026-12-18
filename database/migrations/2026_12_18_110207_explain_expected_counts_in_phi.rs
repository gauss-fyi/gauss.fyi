use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-4' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = explain_counts(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: &body,
            slots: Json(crate::cms::extract_slots(&body)),
            draft_body: draft.as_deref().map(explain_counts),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn explain_counts(body: &str) -> String {
    body.replacen("{{counts}}", EXPLANATION, 1).replace(
        "We can also calculate it directly from the four counts",
        r"We calculate $\phi$ directly from the four observed counts",
    )
}

const EXPLANATION: &str = r#"Phi measures how much the counts we observe differ from what we’d expect if the two variables were independent. Its sign tells us the direction of the association.

{{counts}}

The row and column totals are the **marginal totals**. To find the expected count for cell $a$, we multiply its row total by its column total and divide by the total number of cats.

{{expectedA}}"#;
