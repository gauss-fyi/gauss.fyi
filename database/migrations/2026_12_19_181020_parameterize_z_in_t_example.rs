use laravel::db::{self, Json, Transaction, col, values};

const PREVIOUS: &str = r#"Suppose $z=1.5$. If we underestimate $\sigma$ by 25%, then $s=0.75\sigma$. Our test statistic becomes

$$t=1.5\times\frac{\sigma}{0.75\sigma}=1.5\times\frac{4}{3}=2.$$

That’s enough to cross the normal cutoff of $1.96$. Select an overestimate or underestimate to see how often we’d make an error that large in the same direction."#;

const LIVE: &str = r#"Suppose {{zScore}}. If $s$ is {{relativeSD}}, then {{sampleSD}}. Our test statistic becomes

{{ratioCalculation}}

That puts $t$ {{position}} the normal cutoffs of $\pm1.96$.

Choose one value to hold fixed. Move either of the other two sliders to see how they’re related."#;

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
    let updated = body.replace(PREVIOUS, LIVE);
    let updated_draft = draft.as_deref().map(|text| text.replace(PREVIOUS, LIVE));
    let slots = crate::cms::extract_slots(&updated);
    if updated == body || updated_draft.as_deref().is_some_and(|text| crate::cms::extract_slots(text) != slots) {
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
