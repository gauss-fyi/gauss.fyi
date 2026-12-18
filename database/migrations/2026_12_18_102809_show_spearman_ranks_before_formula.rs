use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: ranks_first(&body),
            draft_body: draft.as_deref().map(ranks_first),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn ranks_first(body: &str) -> String {
    const OLD: &str = r"We then calculate Pearson’s correlation on the ranks $R_x$ and $R_y$.";
    const NEW: &str =
        r"We then calculate [Pearson’s $r$](/concepts/correlation#pearsons-r) on the ranks $R_x$ and $R_y$.";
    const WIDGETS: &str = "{{plot}}\n\n{{rankCalculation}}";
    let Some((intro, rest)) = body.split_once(OLD) else {
        return body.to_owned();
    };
    let Some((formula, end)) = rest.split_once(WIDGETS) else {
        return body.to_owned();
    };
    format!("{intro}{WIDGETS}\n\n{NEW}{}{end}", formula.trim_end())
}
