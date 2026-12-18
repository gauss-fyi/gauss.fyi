use laravel::db::{self, Json, Transaction, col, values};

const TABLES: &str = r#"{{samples}}

### Percentage of simulated sample means within 1, 2, and 2.576 SEs of the population mean

{{simulatedCoverage}}

### Percentage of the area under the standard normal curve within 1, 2, and 2.576 standard deviations of zero

{{normalCoverage}}"#;

fn add_tables(body: &str) -> String {
    body.replacen("{{samples}}", TABLES, 1)
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_tables(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body, draft_body: draft.as_deref().map(add_tables), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
