use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (page, size, shape) = db::query!(
        "SELECT p.id, a.body, b.body FROM concepts c
         JOIN concept_pages p ON p.concept_id = c.id
         JOIN content_blocks a ON a.concept_page_id = p.id AND a.block_key = 'step-2'
         JOIN content_blocks b ON b.concept_page_id = p.id AND b.block_key = 'step-3'
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND NOT a.has_draft AND NOT b.has_draft FOR UPDATE OF a, b"
    )
    .select_one_as::<(i64, String, String)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Expected two saved CLT comparisons without pending drafts"))?;

    // Keep the existing explanations and both optional examples around one set of controls.
    let (shape_intro, shape_end) = shape
        .split_once("{{shapes}}")
        .ok_or_else(|| std::io::Error::other("Missing CLT shape comparison"))?;
    let (size_intro, size_end) = size
        .split_once("{{experiment}}")
        .ok_or_else(|| std::io::Error::other("Missing CLT sample size comparison"))?;
    let (shape_summary, village) = shape_end
        .split_once(":::details")
        .ok_or_else(|| std::io::Error::other("Missing CLT standard error example"))?;
    let body = [
        shape_intro.trim(),
        size_intro.trim(),
        "{{shapes}}",
        shape_summary.trim(),
        size_end.trim(),
    ]
    .join("\n\n")
        + "\n\n:::details"
        + village;
    let slots = Json(crate::cms::extract_slots(&body));
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-2"))
        .update(values! {
            label: "Population shape & N", title: "Relationship between population shape and sample size",
            body: body, slots: slots, updated_at: laravel::now(),
        })
        .await?;
    db::query!("DELETE FROM content_blocks WHERE concept_page_id = {page} AND block_key = 'step-3'")
        .delete()
        .await?;
    Ok(())
}
