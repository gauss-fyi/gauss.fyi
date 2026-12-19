use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let previous = "Use the slider to change $z$ or $t$. Select a row in the table to change $s$.";
    let hint = "Use the slider to change $z$ and select a row in the table to change $s$.";
    let old_heading = "### The same error has the same effect at any sample size";
    let heading = "### How percentage errors in the sample standard deviation affect the test statistic";
    db::query!(
        "UPDATE content_blocks b SET
            body = replace(replace(b.body, {previous}, {hint}), {old_heading}, {heading}),
            draft_body = replace(replace(b.draft_body, {previous}, {hint}), {old_heading}, {heading}),
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3'
           AND (strpos(b.body, {previous}) > 0 OR strpos(b.draft_body, {previous}) > 0
                OR strpos(b.body, {old_heading}) > 0 OR strpos(b.draft_body, {old_heading}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
