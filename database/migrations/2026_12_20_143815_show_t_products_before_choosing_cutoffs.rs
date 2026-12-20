use laravel::db::{self, Json, Transaction, col, values};

const MIXTURE: &str = r" **The t-distribution is, in fact, a weighted mixture of normal distributions, each scaled by a different possible value of $\frac{\sigma}{s}$.** The weight given to each scale depends on how frequently we would observe it through repeated sampling.";

fn show_products(body: &str) -> String {
    body.replace(MIXTURE, "")
        .replace("### Finding the critical values by simulation", "### Simulating the t-distribution")
        .replace(
            "For a two-sided test, we care about how far",
            r"{{products}}

The first histogram shows the values of $\sigma/s$. The second shows what happens when we multiply each $z$ by its corresponding $\sigma/s$. **The products follow a t-distribution.**

### Choosing the critical value

For a two-sided test, we care about how far",
        )
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = show_products(&body);
    let updated_draft = draft.as_deref().map(show_products);
    let slots = crate::cms::extract_slots(&updated);
    if !updated.contains("{{products}}")
        || updated == body
        || updated_draft
            .as_deref()
            .is_some_and(|text| crate::cms::extract_slots(text) != slots)
    {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(slots), body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
