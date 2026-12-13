use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let page_id = db::query!(
        "SELECT p.id FROM concept_pages p
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'normal-distributions-in-nature' AND p.slug = 'genetics'"
    )
    .scalar::<i64>()
    .await?;

    let Some(page_id) = page_id else {
        return Ok(());
    };

    for (key, label, title) in [
        ("step-1", "Genes and height", "How much of our height is genetic?"),
        (
            "step-2",
            "Gene variants and alleles",
            "How do we inherit alleles that influence height?",
        ),
        (
            "step-3",
            "One person’s alleles",
            "How do a person’s alleles contribute to their height?",
        ),
        (
            "step-4",
            "Many people’s heights",
            "Simulating the heights of a population",
        ),
        (
            "step-5",
            "Normally distributed heights",
            "Why do heights follow a normal distribution?",
        ),
        (
            "step-6",
            "Variant count matters",
            "What happens when fewer genetic variants influence height?",
        ),
        (
            "step-7",
            "Genes in the real world",
            "How well does our simulation reflect human genetics?",
        ),
    ] {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key))
            .update(values! { label: label, title: title, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
