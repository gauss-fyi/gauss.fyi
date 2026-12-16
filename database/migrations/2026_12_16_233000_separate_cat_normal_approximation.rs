use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((page, body, label, title)) = db::query!(
        "SELECT p.id, b.body, b.label, b.title FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-3'"
    )
    .select_one_as::<(i64, String, String, String)>()
    .await?
    else {
        return Ok(());
    };

    // Move only the original normal-curve exercise. Preserve edits to the distribution step.
    let updated = distribution_body(&body);
    let original_label = label == "The shape of the distribution";
    let original_title = title == "What happens as we increase the sample size?";
    if updated != body || original_label || original_title {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-3"))
            .update(values! {
                label: if original_label { "Sampling distribution" } else { &label },
                title: if original_title { "What is a sampling distribution and how do we use it?" } else { &title },
                body: updated, updated_at: laravel::now(),
            })
            .await?;
    }

    let normal = format!("{INTRO}\n\n{{{{shape}}}}\n\n{CLOSING}");
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("position").ge(4))
        .increment("position", 1)
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-normal-approximation", position: 4,
            label: "The normal approximation", title: "What happens as we increase the sample size?",
            slots: Json(crate::cms::extract_slots(&normal)), body: normal,
            has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn distribution_body(body: &str) -> &str {
    let without_closing = body.strip_suffix(CLOSING).unwrap_or(body).trim_end();
    if without_closing.strip_prefix(INTRO).map(str::trim) == Some("{{shape}}") {
        DISTRIBUTION
    } else {
        without_closing
    }
}

const DISTRIBUTION: &str = "A sampling distribution is the distribution of a statistic, such as the mean, over all possible random samples of the same size from a population. It is the foundation of frequentist statistical inference.

Below, we show an approximation of a sampling distribution. We do this by drawing 10 million samples from our population and plotting them. Pick a sample size and click Draw samples.

{{shape}}";

const INTRO: &str =
    "Let’s go back to the mean. This time we’ll draw 10,000 samples and change how many cats we pick for each one.

Start with one cat per sample. What shape would we expect the distribution of the means to have?";

const CLOSING: &str = "As we increase the sample size, the distribution of the means gets narrower and looks more like the normal curve. Try drawing a population with two peaks. How many cats per sample does it take for the two peaks to disappear?";
