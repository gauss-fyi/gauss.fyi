use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'"
    )
    .scalar::<i64>()
    .await?
    else {
        return Ok(());
    };
    db::query!(
        "UPDATE concept_pages SET title = 'What is a p-value?'
         WHERE id = {page_id} AND title IS NULL AND NOT has_draft"
    )
    .update()
    .await?;
    for &(key, label, title, body) in STEPS {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "step-1",
        "Hypothesis testing",
        "The logic of null hypothesis significance testing and p-values",
        r#"P-values are one of the most misunderstood and misapplied concepts in statistics. In this walkthrough, we will explain what they are and how to interpret them.

### Null hypothesis significance testing

A p-value quantifies the probability of observing a result at least as extreme as ours if the null hypothesis is true.

Let us illustrate with an example. In our explainer on [sampling distributions](/concepts/sampling-distribution/sample-means), we used the example of a village of cats, where we want to estimate how far the average cat travels each day. This example is inspired by [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc). All cats in our simulated village roam outside. Some don’t go far, while others routinely take long journeys.

The shape of this hypothetical population is shown below. You can draw any population shape you want and the example will automatically update.

{{population}}

Now, suppose a past study reported that cats travel about {{populationMean}} per day.

We plan to sample cats from the above population to test whether the mean of our sample is compatible with this past evidence. We state our null hypothesis as:

$H_0: \mu =$ {{populationMean}}

Our alternative hypothesis is that the average distance is either greater than or less than {{populationMean}} per day.

$H_a: \mu \ne$ {{populationMean}}

### Collect a sample

Let's simulate collecting a sample. Press the "Draw sample" button to collect a sample from the above population.

{{sample}}

Our sample mean is **{{sampleMean}}**. The null hypothesis says the population mean is **{{populationMean}}**.

**How unusual is our sample mean if the null hypothesis is true?**"#,
    ),
    (
        "step-2",
        "Sampling distribution",
        "The sampling distribution under the null hypothesis",
        r#"The **sampling distribution of the mean** tells us how the means of all possible samples of the same size are distributed.

{{sample}}

Our sample of {{sampleSize}} cats had a mean of **{{sampleMean}}**.

Let’s use simulation to force the null hypothesis to be true by setting the population mean to {{populationMean}}.  We’ll draw 10,000 samples of size {{sampleSize}} from this population and calculate the mean for each sample.

How many of those sample means will be {{criterion}}?

{{distribution}}

Of our 10,000 simulated samples, **{{extremeCount}}** had a mean {{comparison}}. We’ve marked those sample means in red.

That proportion, **{{percentage}}**, is our estimate of the **{{sided}} p-value**.

{{count}}

If the true population mean were {{populationMean}}, we’d expect a sample mean {{extreme}} {{sampleMean}} about **{{percentage}}** of the time.

To better understand the logic of how the above histogram was created, explore the [sampling distribution](/concepts/sampling-distribution/sample-means#many-samples).

### One-sided and two-sided hypothesis tests

In a two-sided test, we count both tails because we ask whether the average distance **differs from** {{populationMean}}.

If we’d asked whether the average distance is **greater than** {{populationMean}}, we’d count only sample means of {{sampleMean}} or more. That’s a **one-sided test**. We choose the direction before we draw the sample.

On the next page, we will use the same sample to calculate and interpret a p-value when we don’t know the population distribution."#,
    ),
    (
        "step-3",
        "Calculating p-values",
        "Calculating and interpreting a p-value",
        r#"On the last page, we could draw as many samples as we wanted from our population of cats. In practice, we will have just one sample to work with. We will need to use the properties of known probability distributions, like the normal distribution or Student's $t$-distribution, to make inferences about the population from the sample.

Our sample is depicted below.

{{sample}}

Let's now walk through the steps for calculating p-values.

### State the null hypothesis

We want to test whether we can reject the hypothesis that our village cats travel an average of {{nullMean}} per day.

{{hypothesis}}

### Decide on $\alpha$

Before we collect our sample, we decide how small the p-value needs to be for us to reject the null hypothesis. We call this threshold the **significance level**, $\alpha$. We reject the null hypothesis if $p \leq \alpha$.

A common choice is $\alpha = 0.05$, but some studies use a smaller threshold, like $\alpha = 0.01$. Some studies in genetics and genomics use even smaller thresholds, such as $5 \times 10^{-8}$ [@yengo2022].

{{alpha}}

### Calculate the test statistic

We then need to calculate how many estimated standard errors our sample mean of {{sampleMean}} is from {{nullMean}}.

To do this, we first calculate our [standard error estimate](/concepts/sampling-distribution/sample-means#standard-error) by dividing the sample standard deviation by the square root of the sample size.

{{standardError}}

We subtract the hypothesized mean from our sample mean and divide by the estimated standard error. We call the result the **t-statistic**.

{{calculation}}

### Calculate and interpret the p-value

In many common statistical tests, like testing a sample mean or a coefficient in a linear regression, we use the $t$-distribution. Other tests, like those commonly used in logistic regression, rely on the standard normal distribution.

As the degrees of freedom increase, the $t$-distribution approaches the standard normal distribution, so the difference is usually negligible with large samples.

We then use the $t$-distribution with {{df}} degrees of freedom. For this two-sided test, we add the areas of both tails.

{{tails}}

{{interpretation}}

The p-value tells us **how unusual our observed t-statistic would be** if the null hypothesis were true. It **does not** tell us the probability that the null hypothesis is true.

{{decision}}"#,
    ),
];
