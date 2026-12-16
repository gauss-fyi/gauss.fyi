use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, previous, label, title)) = db::query!(
        "SELECT b.id, b.body, b.label, b.title FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-1' AND NOT b.has_draft"
    )
    .select_one_as::<(i64, String, String, String)>()
    .await?
    else {
        return Ok(());
    };
    let Some(intro) = previous.trim_end().strip_suffix(SAMPLING) else {
        return Ok(());
    };
    let intro = if intro.trim_end() == ORIGINAL {
        VILLAGE
    } else {
        intro.trim_end()
    };
    let body = format!("{intro}\n\n{POPULATION}");
    let label = if label == "One sample" {
        "Identify population"
    } else {
        &label
    };
    let title = if title == "How far do cats travel in a day?" {
        "How far on average do a population of cats travel each day?"
    } else {
        &title
    };
    db::table("content_blocks")
        .filter(col("id").eq(id) & col("body").eq(previous) & col("has_draft").eq(false))
        .update(values! {
            label: label, title: title,
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const SAMPLING: &str = r#"Let’s pick five cats at random and calculate their mean. How much does it change when we pick another five?

{{sample}}"#;

const POPULATION: &str = r#"{{population}}

The above is our **population** of cats. It includes **all** cats in the village, so our mean and standard deviation are exact."#;

const ORIGINAL: &str = r#"{{cat}}In [The Secret Life of the Cat](https://www.youtube.com/watch?v=boNpCtHgM8c), researchers fitted 50 cats in an English village with GPS collars [@catHorizon2013].

Imagine a village of our own. Most cats stay indoors. A few cover several kilometers a day. For each cat, we record the average distance it travels outdoors per day, rounded to the nearest quarter kilometer."#;

const VILLAGE: &str = r#"{{cat}}In [The Secret Life of the Cat](https://www.youtube.com/watch?v=boNpCtHgM8c), researchers fitted 50 cats in an English village with GPS collars [@catHorizon2013]. They observed that some cats travel quite far distances in a day, predictably congregate, and negotiate territorial boundaries.

Imagine a cat village of our own where most are indoors cats who stay inside, but some are outdoors cats who regularly leave home. Some outdoors cats stay nearby, while others cover several kilometers a day.

Below, we simulate this population, recording the average distance a cat travels outdoors per day. You can edit the shape of it below by drawing any shape you want."#;
