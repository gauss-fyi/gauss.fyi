use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let old = r#"{{compare}}

The orange curve shows the [standard normal distribution](/concepts/normal-distribution). How closely do the standardized sample means follow it?

Try the same population with a sample size of 2. Then increase the sample size to 100. Drawing **more samples** gives us a clearer picture of the [sampling distribution](/concepts/sampling-distribution/sample-means#normal-approximation). Increasing the **number of observations in each sample** changes its shape."#;
    let new = "Click the button below to show the [standard normal curve](/concepts/normal-distribution).\n\n{{compare}}";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
         draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'central-limit-theorem'
         AND p.slug = 'sample-means' AND b.block_key = 'step-1' AND strpos(b.body, {old}) > 0"
    )
    .update()
    .await?;
    Ok(())
}
