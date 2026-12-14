use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let previous = "Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2, the standard deviation would be about 0.71.";
    let transition = "This shape now *almost* perfectly resembles the normal curve.";
    let previous_ending = "The result is greater than 1. We haven’t yet scaled the function so that the total area under the curve is 1, as required for a probability density function.";
    let ending = "The result is greater than 1. This is because we haven’t yet scaled the function so that the total area under the curve is 1, which is required for a probability density function.";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(REPLACE(body, {previous}, {transition}), {previous_ending}, {ending}), updated_at = {now}
         WHERE block_key = 'step-4' AND NOT has_draft
           AND (strpos(body, {previous}) > 0 OR strpos(body, {previous_ending}) > 0)
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p
               JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
           )"
    )
    .update()
    .await?;
    Ok(())
}
