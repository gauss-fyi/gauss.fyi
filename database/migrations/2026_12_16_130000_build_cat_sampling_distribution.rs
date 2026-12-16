use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(id) = db::table("concepts")
        .filter(col("slug").eq("sampling-distribution"))
        .value::<i64>("id")
        .await?
    else {
        return Ok(());
    };
    let Some(page) = db::table("concept_pages")
        .filter(col("concept_id").eq(id) & col("slug").eq("sample-means"))
        .value::<i64>("id")
        .await?
    else {
        return Ok(());
    };

    db::table("concepts")
        .filter(col("id").eq(id))
        .update(values! {
            component: "Concepts/CatSampling", level: "Beginner", updated_at: laravel::now(),
        })
        .await?;
    db::table("concepts").filter(col("id").eq(id) & col("summary").eq("Draft outline")).update(values! {
        summary: "See how a sampling distribution takes shape as we draw samples of cats and calculate how far they travel.",
    }).await?;
    db::table("concept_pages")
        .filter(col("id").eq(page) & col("label").eq("Outline"))
        .update(values! {
            label: "Cat travels", updated_at: laravel::now(),
        })
        .await?;
    for (index, (label, title, body)) in STEPS.iter().copied().enumerate() {
        db::table("content_blocks")
            .filter(
                col("concept_page_id").eq(page)
                    & col("block_key").eq(format!("step-{}", index + 1))
                    & col("has_draft").eq(false)
                    & col("body").eq(""),
            )
            .update(values! {
                label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)),
                updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str)] = &[
    (
        "One sample",
        "How far do cats travel in a day?",
        r#"{{cat}}In [The Secret Life of the Cat](https://www.youtube.com/watch?v=boNpCtHgM8c), researchers fitted 50 cats in an English village with GPS collars [@catHorizon2013].

Imagine a village of our own. Most cats stay indoors. A few cover several kilometers a day. For each cat, we record the average distance it travels outdoors per day, rounded to the nearest quarter kilometer.

Let’s pick five cats at random and calculate their mean. How much does it change when we pick another five?

{{sample}}"#,
    ),
    (
        "Many samples",
        "What is a sampling distribution?",
        r#"Every possible random sample of five cats has a mean. The distribution of those means weighted by how often each occurs is the **sampling distribution of the mean**.

We can approximate it by drawing many samples. Each sample contributes one value to the bottom graph.

{{samples}}

Any statistic has a sampling distribution. Try the median. How many of the five distances have to be zero for the median to be zero?"#,
    ),
    (
        "The shape of the distribution",
        "What happens as we increase the sample size?",
        r#"Let’s go back to the mean. This time we’ll draw 10,000 samples and change how many cats we pick for each one.

Start with one cat per sample. What shape would we expect the distribution of the means to have?

{{shape}}

As we increase the sample size, the distribution of the means gets narrower and looks more like the normal curve. Try drawing a population with two peaks. How many cats per sample does it take for the two peaks to disappear?"#,
    ),
];
