use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let previous = "Suppose {{zScore}}. If $s$ is {{relativeSD}}, then {{sampleSD}}. Our test statistic becomes";
    let example = r#"Suppose the null hypothesis is true. If we drew a large number of samples and calculated $t$ for each one, which two values of $t$ would leave 2.5% of the samples in each tail? Those are the **critical values** we want. Using them, we’d reject a true null hypothesis 5% of the time.

Let’s start by holding {{zScore}} constant and varying the percentage error in $s$. If $s$ is {{relativeSD}}, then {{sampleSD}}. Our test statistic becomes"#;
    let hint = "Use the slider to change $z$ and select a row in the table to change $s$.";
    let question = r"How far do we have to underestimate $\sigma$ for $t$ to exceed $1.96$ when $z=1.5$? Select a row to see the calculation for that $z$-score.";
    db::query!(
        "UPDATE content_blocks b SET
            body = replace(replace(b.body, {previous}, {example}), {hint}, {question}),
            draft_body = replace(replace(b.draft_body, {previous}, {example}), {hint}, {question}),
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3'
           AND (strpos(b.body, {previous}) > 0 OR strpos(b.draft_body, {previous}) > 0
                OR strpos(b.body, {hint}) > 0 OR strpos(b.draft_body, {hint}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
