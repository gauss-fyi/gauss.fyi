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
    db::table("concepts")
        .filter(col("slug").eq("p-values"))
        .update(values! {
            component: "Concepts/PValues",
            summary: "Learn how to calculate and interpret a p-value.",
            updated_at: laravel::now(),
        })
        .await?;
    db::table("concept_pages")
        .filter(col("id").eq(page_id) & col("label").eq("Outline"))
        .update(values! {label: "P-values", updated_at: laravel::now()})
        .await?;
    for &(key, label, title, body) in STEPS {
        db::table("content_blocks")
            .filter(
                col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false)
                & (col("body").eq("") | col("body").like("%[[ allow to draw a population and show the theoretical sampling distribution ]]%"))
            )
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
            })
            .await?;
    }
    db::query!(
        "DELETE FROM content_blocks WHERE concept_page_id = {page_id} AND block_key = 'step-3'
         AND NOT has_draft AND draft_body IS NULL AND body = ''"
    )
    .delete()
    .await?;
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "step-1",
        "Null hypotheses",
        "Sampling distributions, null hypothesis significance testing, and p-values",
        r#"P-values are one of the most misunderstood and misapplied concepts in statistics. In this walkthrough, we will explain what they are and how to interpret them.

P-values cannot be understood without also understanding what a [sampling distribution](/concepts/sampling-distribution/sample-means) is and the logic of null hypothesis significance testing.

In our explainer on sampling distributions, we used the example of a village of cats, where we want to estimate how far the average cat travels each day. This example is inspired by [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc). All cats in this village roam outside. Some don’t go far, while others routinely take long journeys.

### Sampling distributions

When we take a random sample from a population, we can consider that sample as one of all the possible samples that could be drawn. The sampling distribution of the mean tells us how the means of all possible samples of the same size are distributed.

{{population}}

### Null hypothesis significance testing

It is a common practice in statistics to declare a null hypothesis. Suppose we want to test whether the cats travel an average of {{populationMean}} per day.

$H_0: \mu =$ {{populationMean}}

Commonly, an alternative hypothesis is also provided.

$H_a: \mu \ne$ {{populationMean}}

In our simulation, we know the null hypothesis is true because we know how far every cat travels. Let’s draw a sample of {{sampleSize}} cats.

{{sample}}

Our sample mean is **{{sampleMean}}**. If the null hypothesis is true, how often would we get a sample mean at least this far from {{populationMean}}?

{{distribution}}

The above figure shows an approximation of the sampling distribution. We simulated 10,000 samples of size {{sampleSize}} from our population of cats.

Because our alternative hypothesis allows for a difference in either direction, we count sample means of {{lower}} or less and {{upper}} or more.

{{count}}

The proportion of simulated sample means at least as far from {{populationMean}} as ours is our estimate of the **two-sided p-value**.

On the next page, we will use the same sample to calculate and interpret a p-value when we don’t know the population distribution."#,
    ),
    (
        "step-2",
        "Calculating a p-value",
        "Calculating and interpreting a p-value",
        r#"On the last page, we could draw as many samples as we wanted from our population of cats. In practice, we usually have just one sample.

{{sample}}

### State the null hypothesis

We test whether the cats travel an average of {{nullMean}} per day.

{{hypothesis}}

### Calculate the test statistic

Our sample mean is {{sampleMean}}. How many standard errors away is that from {{nullMean}}?

First, we estimate the [standard error](/concepts/sampling-distribution/sample-means#standard-error) by dividing the sample standard deviation by the square root of the sample size.

{{standardError}}

We subtract the hypothesized mean from our sample mean and divide by the estimated standard error. We call the result the **t-statistic**.

{{calculation}}

### Calculate and interpret the p-value

We use the $t$-distribution with {{df}} degrees of freedom. For a two-sided test, we add the areas of both tails.

{{tails}}

{{interpretation}}

The p-value tells us how unusual our result would be if the null hypothesis were true. It doesn’t tell us the probability that the null hypothesis is true.

The simulation counts sample means directly. The $t$-test measures the distance from the hypothesized mean in estimated standard errors. The two p-values can differ. The $t$-test is exact for independent draws from a normal population and approximate for this population."#,
    ),
];
