use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = PREVIOUS;
    let new = EXAMPLES;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
            draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'normal-distribution'
           AND p.slug = 'bell-curve' AND b.block_key = 'step-1'
           AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}

const PREVIOUS: &str = r#"When many small, independent effects add up, we often get something close to a normal distribution. For example:

* [Human height](/concepts/normal-distributions-in-nature/genetics#two-copies) reflects the combined effects of many genes and environmental factors. Researchers have identified about 12,000 genetic variants linked to height [@yengo2022].
* [Measurement errors](/concepts/normal-distributions-in-nature/measurement#watch-errors-accumulate) can follow an approximately normal distribution when many small, independent sources of error contribute to each measurement.
* Think of [a drop of ink spreading through water](/concepts/normal-distributions-in-nature/diffusion#watch-particles-spread). As particles get bumped in random directions, their positions along any one axis spread out in a bell shape around their starting point [@einstein1905]."#;

const EXAMPLES: &str = r#"Random additive processes can generate normal curves. For example:

* [Human heights](/concepts/normal-distributions-in-nature/genetics#two-copies) are determined in part by the small additive and subtractive effects of many genetic variants. About 12,000 variants in the human genome have been linked to height [@yengo2022].
* Measurement instruments with numerous small, independent sources of random error tend to produce an approximately normal [distribution of errors](/concepts/normal-distributions-in-nature/measurement#watch-errors-accumulate).
* Particles that are randomly bumped in any direction, such as [particles of ink dropped in water](/concepts/normal-distributions-in-nature/diffusion#watch-particles-spread), tend to disperse normally around their starting point along each axis [@einstein1905]."#;
