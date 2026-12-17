use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE concepts SET position = CASE WHEN slug = 'normal-distribution' THEN 4 ELSE position + 1 END,
            updated_at = {now}
         WHERE slug = 'normal-distribution' OR position BETWEEN 4 AND 87"
    )
    .update()
    .await?;

    let before = "[often looks more and more like the normal curve](/concepts/sampling-distribution/sample-means#normal-approximation).";
    let after = format!(
        "{before} This allows for the construction of confidence intervals and p-values, common tools for statistical inference and describing uncertainty of sample estimates."
    );
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {before}, {after}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'normal-distribution'
           AND p.slug = 'bell-curve' AND b.block_key = 'step-1' AND NOT b.has_draft
           AND strpos(b.body, {before}) > 0 AND strpos(b.body, {after}) = 0"
    )
    .update()
    .await?;

    // Only retire the empty outline. The standard error lesson lives in the sampling walkthrough.
    db::query!(
        "DELETE FROM concepts c WHERE c.slug = 'standard-error' AND c.summary = 'Draft outline'
         AND NOT EXISTS (SELECT 1 FROM explorations WHERE concept_id = c.id)
         AND NOT EXISTS (
             SELECT 1 FROM concept_pages p LEFT JOIN content_blocks b ON b.concept_page_id = p.id
             WHERE p.concept_id = c.id AND (p.has_draft OR b.has_draft OR b.body <> ''
                 OR EXISTS (SELECT 1 FROM content_revisions WHERE concept_page_id = p.id)))"
    )
    .delete()
    .await?;
    Ok(())
}
