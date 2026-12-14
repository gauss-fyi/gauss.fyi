use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let original = r#"We use Student’s t-distribution when making inferences about means because it accounts for the uncertainty that comes from estimating the standard error. We’ll explain the mathematical reasons why later.

First, let’s demonstrate the problem with using the normal distribution when we estimate the standard error from a small sample.

Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. The school makes sure that neither students nor instructors share notes or otherwise allow “cross-contamination” between groups. (This is imaginary, after all.)

Now, imagine the new curriculum is equal in quality to the old one and we accurately measure student learning on a scale of 0 to 100. The true mean score in both groups is 85.

Below, we can simulate up to a million repetitions of this trial. With $\alpha=0.05$, we expect false positives about 5% of the time. That is, about 5% of the time, we’ll incorrectly reject the null hypothesis that the two curricula produce the same mean score."#;
    let intro = r#"We use Student’s t-distribution when making inferences about means because it accounts for the uncertainty that comes from estimating the standard error. We’ll explain the mathematical reasons why later.

Let's first demonstrate the problem with using the normal distribution when we estimate the standard error from a small sample."#;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET body = {intro}, updated_at = {now}
         WHERE block_key = 'clinical-trial' AND body = {original}
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}
