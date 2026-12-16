use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((page, previous, label, title)) = db::query!(
        "SELECT p.id, b.body, b.label, b.title FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-2' AND NOT b.has_draft"
    )
    .select_one_as::<(i64, String, String, String)>()
    .await?
    else {
        return Ok(());
    };

    let Some((intro, rest)) = previous.split_once("Every possible random sample of five cats") else {
        return Ok(());
    };
    let many = format!("Every possible random sample of five cats{rest}");
    let intro = if intro.trim().is_empty() {
        INTRO.to_owned()
    } else {
        intro
            .trim()
            .replace("invaseive", "invasive")
            .replace("option is take", "option is to take")
    };
    let body = format!("{intro}\n\n{{{{samples}}}}");
    let label = if label == "Many samples" {
        "Taking a sample"
    } else {
        &label
    };
    let title = if title == "What is a sampling distribution?" {
        "Taking a sample of cats"
    } else {
        &title
    };
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-2"))
        .update(values! {
            label: label, title: title, slots: Json(crate::cms::extract_slots(&body)),
            body: body, updated_at: laravel::now(),
        })
        .await?;
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("position").ge(2))
        .increment("position", 1)
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-many-samples", position: 2,
            label: "Many samples", title: "What is a sampling distribution?",
            slots: Json(crate::cms::extract_slots(&many)), body: many,
            has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const INTRO: &str = "It's famously difficult to herd cats, and GPS collars are expensive and invasive, so it is implausible for us to track the travel of all the cats in the village.

Our next best option is to take a random sample of cats.";
