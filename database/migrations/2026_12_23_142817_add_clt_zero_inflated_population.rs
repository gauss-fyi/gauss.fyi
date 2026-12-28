use laravel::db::{self, Json, Transaction, col, values};

fn add_commute(text: &str) -> laravel::Result<String> {
    let heading = "### Zero-inflated populations";
    let slot = "{{commute}}";
    if text.contains(slot) {
        return Ok(text.to_owned());
    }
    if let Some((before, section)) = text.split_once(heading) {
        if section.contains("[[ put it here ]]") {
            return Ok(format!(
                "{before}{heading}{}",
                section.replacen("[[ put it here ]]", slot, 1)
            ));
        }
        return Err(std::io::Error::other("Missing commute simulation placeholder").into());
    }
    let (before, after) = text
        .split_once("### A binomial example")
        .ok_or_else(|| std::io::Error::other("Missing CLT binomial example"))?;
    Ok(format!("{before}{heading}\n\n{slot}\n\n### A binomial example{after}"))
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, current, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT comparison step"))?;
    let body = add_commute(&current)?;
    let draft_body = draft.as_deref().map(add_commute).transpose()?;
    let slots = Json(crate::cms::extract_slots(&body));
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, slots: slots, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
