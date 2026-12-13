use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (page, key, label, title) in [
        (
            "measurement",
            "step-5",
            "Normally distributed errors",
            "Why do measurement errors follow a normal distribution?",
        ),
        (
            "measurement",
            "step-6",
            "Sources of error",
            "How does the number of sources of error affect the distribution?",
        ),
        (
            "measurement",
            "step-7",
            "Gauss and Ceres",
            "How did Gauss predict where to find Ceres?",
        ),
        (
            "diffusion",
            "step-4",
            "Particle positions",
            "Where do the particles end up?",
        ),
        (
            "diffusion",
            "step-5",
            "Normally distributed positions",
            "Why do particle positions follow a normal distribution?",
        ),
        (
            "diffusion",
            "step-6",
            "Diffusion over time",
            "What happens to the distribution as time passes?",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks
             SET label = {label}, title = {title}, updated_at = {now}
             WHERE block_key = {key} AND concept_page_id IN (
                 SELECT p.id FROM concept_pages p
                 JOIN concepts c ON c.id = p.concept_id
                 WHERE c.slug = 'normal-distributions-in-nature' AND p.slug = {page}
             )"
        )
        .update()
        .await?;
    }

    Ok(())
}
