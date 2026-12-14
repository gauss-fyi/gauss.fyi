use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let old = "Let’s start with a drug that has **no effect**. If we repeat the trial thousands of times, how often will we conclude that it changes blood pressure? What happens if we switch to a drug that really does lower blood pressure?";
    let new = "In our simulation, the drug has **no effect**. If we repeat the trial thousands of times, how often will we conclude that it changes blood pressure?";
    db::query!(
        "UPDATE content_blocks SET body = replace(body, {old}, {new}), updated_at = {now}
         WHERE block_key = 'clinical-trial' AND strpos(body, {old}) > 0
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
