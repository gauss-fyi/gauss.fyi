use laravel::db::{self, Json, Transaction};

const LESSON: &str = r#"The Central Limit Theorem is a foundational concept in statistical inference. It helps explain why we can use the normal distribution to make inferences about a population mean. In plain English, here’s what it says.

1. If we take **repeated random samples** of the same size from a population,
2. and the observations in each sample are **independent**,
3. the distribution of the **standardized sample means**
4. approaches the **standard normal distribution** as the **sample size increases**.
5. This holds for populations of **any shape**,
6. as long as the population has **finite, nonzero variance**.

### Draw a population of any shape

{{population}}

### Take repeated random samples of the same size

Each time we draw an observation, we put it back before drawing the next one. That way, the distribution we draw from stays the same throughout the experiment.

{{samples}}

### Calculate their means

We add up the observations in each sample and divide by the sample size $n$. Each sample gives us one mean, $\bar{x}$.

{{means}}

### Standardize the sample means

We know the population standard deviation $\sigma$ because we chose the population. We use it to calculate the [standard error](/concepts/sampling-distribution/sample-means#standard-error), the standard deviation of the sampling distribution of the mean.

{{standardError}}

To standardize each sample mean, we subtract the population mean $\mu$ and divide by the standard error. The result tells us how many standard errors the sample mean is above or below $\mu$.

{{standardize}}

Subtracting $\mu$ centers the distribution of sample means at zero. Dividing by its standard deviation gives it a standard deviation of one.

$$\operatorname{E}(Z) = \frac{\mu-\mu}{\sigma/\sqrt{n}} = 0$$

$$\operatorname{SD}(Z) = \frac{\operatorname{SD}(\bar X)}{\sigma/\sqrt{n}} = \frac{\sigma/\sqrt{n}}{\sigma/\sqrt{n}} = 1$$

These properties hold at **any sample size**. What changes as the sample size increases is the shape of the distribution.

### Plot the standardized sample means

{{plot}}

### Compare to the standard normal distribution

The orange curve shows the [standard normal distribution](/concepts/normal-distribution). How closely do the standardized sample means follow it?

Try the same population with a sample size of 2. Then increase the sample size to 100. Drawing **more samples** gives us a clearer picture of the [sampling distribution](/concepts/sampling-distribution/sample-means#normal-approximation). Increasing the **number of observations in each sample** changes its shape."#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let slots = Json(crate::cms::extract_slots(LESSON));
    let now = laravel::now();
    // Only replace the original lesson or the author's partial rewrite.
    db::query!(
        "UPDATE content_blocks b SET body = {LESSON}, slots = {slots}, updated_at = {now},
         label = 'What is the CLT?', title = 'What does the Central Limit Theorem tell us?'
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'central-limit-theorem'
         AND p.slug = 'sample-means' AND b.block_key = 'step-1' AND NOT b.has_draft
         AND md5(b.body) IN ('acd574347d7542b121fca87c1bfd5802', 'e9729157575bf80ef73636eafbaeb653')"
    )
    .update()
    .await?;
    Ok(())
}
