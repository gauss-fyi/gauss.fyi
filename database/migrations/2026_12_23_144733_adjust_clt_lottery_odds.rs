use laravel::db::{self, Transaction, col, values};

const ORIGINAL: &str = "The probability of winning is low, 0.01%";
const LOTTERY: &str = "The probability of winning is low, 0.005%";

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
    let body = current.replace(ORIGINAL, LOTTERY);
    let draft_body = draft.as_ref().map(|text| text.replace(ORIGINAL, LOTTERY));
    if body == current && draft_body == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
