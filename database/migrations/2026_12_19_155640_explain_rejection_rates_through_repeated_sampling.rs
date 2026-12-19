use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (step, old, new) in [
        (
            "step-1",
            "samples of {{sampleSize}} cats from a normal population",
            "samples of {{sampleSize}} cats",
        ),
        (
            "step-1",
            "the t-distribution remains accurate at all sample sizes.",
            "the t cutoffs keep the rejection rate close to 5% at every sample size in this simulation.",
        ),
        (
            "step-2",
            "Because travel distances in our simulated village follow a normal distribution, we can calculate how often we’d reject a true null hypothesis over many samples.",
            "What happens to the rejection rate as we change the sample size? We can find out by repeating the simulation at each sample size and counting how often we reject the null hypothesis.\n\nThe table shows the **expected rejection rates** for the two sets of cutoffs.",
        ),
        (
            "step-3",
            "As we draw more samples, the rejection rate with the t cutoffs approaches 5%.",
            "In this simulation, the rejection rate with the t cutoffs approaches 5% as we draw more samples.",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
                draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
             AND b.block_key = {step}
             AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
