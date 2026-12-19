use laravel::db::{self, Json, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let slots = Json(crate::cms::extract_slots(BODY));
    let opening = "We want to reject a true null hypothesis 5% of the time.";
    db::query!(
        "UPDATE content_blocks b SET body = {BODY}, slots = {slots}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3' AND NOT b.has_draft AND NOT p.has_draft
           AND starts_with(b.body, {opening})"
    )
    .update()
    .await?;
    Ok(())
}

const BODY: &str = r#"Recall that for samples of 5 cats, we’d reject a true null hypothesis 12.16% of the time using the normal distribution’s critical values of $\pm 1.96$. How far from zero would we have to move those critical values to bring the rejection rate down to 5%?

If we knew the population standard deviation $\sigma$, we could use the true standard error to calculate our test statistic $z$.

$$z=\frac{\bar{x}-\mu_0}{\sigma/\sqrt{n}}$$

When we substitute the sample standard deviation $s$ for $\sigma$, we can write our test statistic $t$ in terms of $z$.

$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}=z\times\frac{\sigma}{s}$$

The population standard deviation $\sigma$ stays the same, but $s$ varies from sample to sample. If we underestimate $\sigma$ by 50%, we multiply $z$ by 2. If we overestimate it by 50%, we multiply $z$ by $2/3$.

When the null hypothesis is true in our simulation, the values of $t$ follow the [t-distribution](/concepts/t-distribution) with $n-1$ [degrees of freedom](/concepts/degrees-of-freedom/free-values). Extreme values occur more often than the standard normal distribution predicts. This is what we mean when we say the t-distribution has **heavier tails**.

### The critical values leave 2.5% in each tail

For a two-sided test at the 5% significance level, we use the 2.5th and 97.5th percentiles of the t-distribution as our **critical values**. Because the tails are heavier, these critical values are farther from zero than $\pm 1.96$.

For 5 cats, we have 4 degrees of freedom. The middle 95% of this t-distribution extends from $-2.776$ to $2.776$. A test statistic of $2.3$ is beyond $1.96$ but within $2.776$. We’d reject the null hypothesis using the normal critical values and **fail to reject it** using the t critical values.

Select 5 cats below and switch between the two sets of critical values. Notice that the curve stays the same. Only the cutoffs change.

{{tails}}

For samples of {{sampleSize}} cats, **{{normalRate}}** of the t-distribution lies outside $\pm 1.96$. Moving the critical values to **±{{critical}}** leaves 5% outside.

### The same samples with different cutoffs

Press **Play** to compare the rejection rates. For each sample, we calculate a single $t$-statistic and compare it with both sets of critical values.

{{comparison}}

As we draw more samples, the rejection rate with the t critical values approaches 5%. Try increasing the number of cats per sample. As our estimate of the standard error becomes more precise, the t critical values get closer to $\pm 1.96$.

We use these same t critical values to construct [95% confidence intervals](/concepts/confidence-intervals)."#;
