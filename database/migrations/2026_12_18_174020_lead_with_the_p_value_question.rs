use laravel::db::{self, Json, Transaction, col, values};

const BODY: &str = r#"P-values are one of the most misunderstood and misapplied concepts in statistics. In this walkthrough, we will explain what they are and how to interpret them.

In our explainer on [sampling distributions](/concepts/sampling-distribution/sample-means), we used the example of a village of cats, where we want to estimate how far the average cat travels each day. This example is inspired by [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc). All cats in this village roam outside. Some don’t go far, while others routinely take long journeys.

{{population}}

### Null hypothesis significance testing

It is a common practice in statistics to declare a null hypothesis. Suppose we want to test whether the cats travel an average of {{populationMean}} per day.

$H_0: \mu =$ {{populationMean}}

Our alternative hypothesis is that the average distance is either greater than or less than {{populationMean}} per day.

$H_a: \mu \ne$ {{populationMean}}

In our simulation, we know the null hypothesis is true because we know how far every cat travels. Let’s draw a sample of {{sampleSize}} cats.

{{sample}}

Our sample mean is **{{sampleMean}}**. If the null hypothesis is true, **how often would we get a sample mean at least this far from {{populationMean}}?**

### The sampling distribution under the null hypothesis

To answer that question, we draw 10,000 samples of size {{sampleSize}} from our population of cats and calculate the mean for each sample.

{{samplingDistribution}}

The histogram approximates the **sampling distribution of the mean**. It tells us how often we’d expect to get different sample means if the null hypothesis were true.

Because our alternative hypothesis allows for a difference in either direction, we count sample means of {{lower}} or less and {{upper}} or more.

{{distribution}}

{{count}}

The proportion of simulated sample means at least as far from {{populationMean}} as ours is our estimate of the **two-sided p-value**.

### One-sided and two-sided hypothesis tests

We counted both tails because we asked whether the average distance **differs from** {{populationMean}}.

If we’d asked whether the average distance is **greater than** {{populationMean}}, we’d count only sample means of {{sampleMean}} or more. That’s a **one-sided test**. We choose the direction before we draw the sample.

On the next page, we will use the same sample to calculate and interpret a p-value when we don’t know the population distribution."#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(id) = db::query!(
        "SELECT b.id FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-1' AND NOT b.has_draft AND b.draft_body IS NULL
           AND b.body LIKE '%### Sampling distributions%### Null hypothesis significance testing%'
         FOR UPDATE OF b"
    )
    .scalar::<i64>()
    .await?
    else {
        return Ok(());
    };
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            title: "The logic of a p-value",
            slots: Json(crate::cms::extract_slots(BODY)),
            body: BODY,
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
