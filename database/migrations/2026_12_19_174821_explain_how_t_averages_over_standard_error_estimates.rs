use laravel::db::{self, Transaction};

const PREVIOUS: &str = r#"The population standard deviation $\sigma$ stays the same, but $s$ varies from sample to sample. If we underestimate $\sigma$ by 50%, we multiply $z$ by 2. If we overestimate it by 50%, we multiply $z$ by $2/3$.

When the null hypothesis is true in our simulation, the values of $t$ follow the [t-distribution](/concepts/t-distribution) with $n-1$ [degrees of freedom](/concepts/degrees-of-freedom/free-values). Extreme values occur more often than the standard normal distribution predicts. This is what we mean when we say the t-distribution has **heavier tails**.

### The critical values leave 2.5% in each tail

For a two-sided test at the 5% significance level, we use the 2.5th and 97.5th percentiles of the t-distribution as our **critical values**. Because the tails are heavier, these critical values are farther from zero than $\pm 1.96$.

For 5 cats, we have $5-1=4$ degrees of freedom. The middle 95% of this t-distribution extends from $-2.776$ to $2.776$. A test statistic of $2.3$ is beyond $1.96$ but within $2.776$. We’d reject the null hypothesis using the normal critical values and **fail to reject it** using the t critical values.

Switch between the two sets of critical values. Notice that the curve stays the same. Only the cutoffs change."#;

const EXPLANATION: &str = r#"But if we don’t know $\sigma$, how can we possibly know how much we’ve multiplied $z$ by?

We can’t tell whether we’ve overestimated or underestimated the standard error **in this particular sample**. What we can work out is how often we’d overestimate or underestimate it *and by how much* over many samples.

### We can work out how the ratio varies

If we double every travel distance, we double both $s$ and $\sigma$. The ratio stays the same.

$$\frac{2\sigma}{2s}=\frac{\sigma}{s}$$

Adding the same distance to every observation also leaves the ratio unchanged. By shifting and rescaling the observations, we can turn any normal distribution into the standard normal distribution.

So we can draw samples of 5 from the [standard normal distribution](/concepts/normal-distribution), where we know $\sigma=1$. We get **the same distribution of ratios** as we would for independent samples of 5 from any other normal distribution.

### The t-distribution accounts for all these possible errors

In this setting, the sample mean and sample standard deviation are independent. Under the null hypothesis, $z$ has a standard normal distribution even when we consider only samples with a particular value of $s$.

When we multiply each $z$-score by its sample’s $\sigma/s$, the distribution of the resulting scores is **the [t-distribution](/concepts/t-distribution)**.

Consider what happens when we underestimate the standard error by 50%. In that case $t=2z$. If we use the normal cutoffs, we’ll reject the null hypothesis whenever

$$\begin{aligned}
|2z|&>1.96\\
|z|&>0.98
\end{aligned}$$

About **33%** of the standard normal distribution lies outside $\pm 0.98$. With an underestimate of this size, we’d reject a true null hypothesis about a third of the time.

We can repeat that calculation for every possible value of $\sigma/s$. To find the area in the two tails of the t-distribution, we **average the rejection probabilities**, giving more weight to errors that occur more often.

To see how this works, we’ve sorted all possible samples by their estimated standard error and divided them into four equally likely groups. Each group accounts for 25% of the samples, so we can simply average the four rejection rates.

Start at $\pm 1.96$ and move the cutoffs farther from zero until the average reaches 5%."#;

const RESULT: &str = r#"For samples of {{sampleSize}} cats, the average rejection rate is **{{normalRate}}** at $\pm 1.96$. At **±{{critical}}**, the average is 5%. The rejection rates in the four groups are still different.

For our original example of 5 cats, the t-distribution has $5-1=4$ [degrees of freedom](/concepts/degrees-of-freedom/free-values). Its critical values of $\pm 2.776$ leave 2.5% in each tail. **We can choose those critical values without knowing how far off our own estimate is.**"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let old_result = r"For samples of {{sampleSize}} cats, **{{normalRate}}** of the t-distribution lies outside $\pm 1.96$. Moving the critical values to **±{{critical}}** leaves 5% outside.";
    db::query!(
        "UPDATE content_blocks b SET
            body = replace(replace(b.body, {PREVIOUS}, {EXPLANATION}), {old_result}, {RESULT}),
            draft_body = replace(replace(b.draft_body, {PREVIOUS}, {EXPLANATION}), {old_result}, {RESULT}),
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3'
           AND (strpos(b.body, {PREVIOUS}) > 0 OR strpos(b.draft_body, {PREVIOUS}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
