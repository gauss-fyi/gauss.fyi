use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = reorganize(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(reorganize),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn reorganize(body: &str) -> String {
    let sections = body
        .replace("{{plot}}\n\n", "")
        .replace("{{plot}}", "")
        .replace("### Pearson’s correlation", "### Pearson’s $r$")
        .replace(
            "We’ll use the same nine pairs of measurements from the previous page. ",
            "",
        )
        .replace("### Spearman’s rank correlation", r"### Spearman’s $\rho$")
        .replace("$r_s", r"$\rho");
    format!("{INTRO}\n\n{}", sections.trim())
}

const INTRO: &str = r#"Two common measures of correlation are **Pearson’s $r$** and **Spearman’s $\rho$** (rho). Pearson’s $r$ uses the measurements themselves. Spearman’s $\rho$ uses their ranks.

Generate a data set below or move the points yourself. We’ll calculate both coefficients using the same nine cats.

{{plot}}"#;
