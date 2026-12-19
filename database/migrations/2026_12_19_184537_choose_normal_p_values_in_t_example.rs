use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let previous = "Let’s start by holding {{zScore}} constant and varying the percentage error in $s$.";
    let example = r#"To find the $z$-scores that correspond to a two-sided [p-value](/concepts/p-values), we put half the p-value in each tail of the standard normal distribution. We’ll use the positive $z$-score.

{{zScore}}. Let’s see how the percentage error in $s$ affects $t$."#;
    let hint = r"How far do we have to underestimate $\sigma$ for $t$ to exceed $1.96$ when $z=1.5$? Select a row to see the calculation for that $z$-score.";
    let question = r"Select a p-value to see the corresponding $z$-score. How far do we have to underestimate $\sigma$ for $t$ to exceed $1.96$ when we start with $p=0.10$?";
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
