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

    let body = table_first(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: &body,
            slots: Json(crate::cms::extract_slots(&body)),
            draft_body: draft.as_deref().map(table_first),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn table_first(body: &str) -> String {
    let Some((before, after)) = body.split_once("{{counts}}") else {
        return body.to_owned();
    };
    let Some((intro, explanation)) = before.split_once("We can also calculate it directly") else {
        return body.to_owned();
    };
    format!(
        "{}\n\n{{{{counts}}}}\n\nWe can also calculate it directly{}\n\n{{{{phiCalculation}}}}{after}",
        intro.trim_end(),
        explanation.trim_end()
    )
}
