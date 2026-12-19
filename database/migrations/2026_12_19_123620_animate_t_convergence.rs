use laravel::db::{self, Json, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let slots = Json(crate::cms::extract_slots(OVERVIEW));
    db::query!(
        "UPDATE content_blocks b SET body = {OVERVIEW}, slots = {slots}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'student-t' AND p.slug = 'overview'
         AND b.block_key = 'step-1' AND NOT b.has_draft AND NOT p.has_draft
         AND (b.body LIKE '%[[ show play animation thing i described above ]]%'
              OR b.body LIKE '%We use the t-distribution when we estimate the standard error of a sample mean from the sample itself.%')"
    )
    .update()
    .await?;
    Ok(())
}

const OVERVIEW: &str = r#"Student’s **t-distribution** is a symmetric, bell-shaped probability distribution centered at zero. Its tails are heavier than those of the [standard normal distribution](/concepts/normal-distribution). This makes values far from zero more likely.

We often use the t-distribution to calculate [confidence intervals](/concepts/confidence-intervals) and [p-values](/concepts/p-values) when we estimate the standard error from the sample. For example, we use it to test whether a population mean differs from a particular value or whether a coefficient in a linear regression differs from zero.

{{comparison}}

The normal distribution has two parameters, the mean $\mu$ and standard deviation $\sigma$. The standard t-distribution shown above has one parameter, the degrees of freedom.

### Degrees of freedom

The shape of the t-distribution depends on its degrees of freedom. For a single sample mean, we have $n-1$ degrees of freedom. For example, a sample of 5 observations gives 4 degrees of freedom. [Learn more about degrees of freedom here.](/concepts/degrees-of-freedom/free-values)

As the degrees of freedom increase, the t-distribution approaches the standard normal distribution. Click “Play” below to watch the t-distribution converge to the normal distribution, starting at 1 degree of freedom.

{{convergence}}

[Why do we use the t-distribution instead of the normal distribution?](/concepts/why-t)"#;
