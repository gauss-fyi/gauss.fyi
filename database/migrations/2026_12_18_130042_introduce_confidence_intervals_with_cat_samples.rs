use laravel::db::{self, Json, Transaction, col, values};

const INTRO: &str = "When we take a random sample from a population, we draw one mean from its sampling distribution. The sampling distribution contains all the sample means of all possible samples of a specific size. When the sampling distribution is approximately normal, we can use the normal curve to quantify how uncertain we are about a sample mean. [Learn more about sampling distributions here](/concepts/sampling-distribution/sample-means). You cannot understand confidence intervals without understanding sampling distributions.";

const VILLAGE: &str = r#"Imagine a cat village of our own. All cats in this village roam outside. Some don’t go far, while others routinely take long journeys.

How far do the cats in our village travel each day, on average?

{{population}}

Below, we draw 10,000 samples and plot the mean distance for each sample. The bars above the histogram show where we’d expect about 68%, 95%, and 99% of the sample means to fall if the sampling distribution were normal.

{{samples}}"#;

fn with_simulation(text: &str) -> String {
    let lead = text.trim().trim_end_matches("We will continue using our example of cats.").trim_end();
    let lead = if lead.is_empty() {
        INTRO.to_owned()
    } else {
        lead.replace(
            "Because sampling distributions approximate the normal distribution, we can use the sampling distribution",
            "When the sampling distribution is approximately normal, we can use the normal curve",
        ).replace(
            "Learn more about sampling distributions here; you cannot",
            "[Learn more about sampling distributions here](/concepts/sampling-distribution/sample-means). You cannot",
        )
    };
    format!("{lead}\n\n{VILLAGE}")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (page, body, draft) = db::query!(
        "SELECT p.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean' AND b.block_key = 'step-1'
         FOR UPDATE OF b"
    )
    .select_as::<(i64, String, Option<String>)>()
    .await?
    .pop()
    .expect("confidence interval outline");

    db::table("concepts")
        .filter(col("slug").eq("confidence-intervals"))
        .update(values! {
            component: "Concepts/ConfidenceIntervals",
            summary: "See how the sampling distribution of the mean helps us construct a confidence interval.",
            updated_at: laravel::now(),
        })
        .await?;
    db::query!(
        "UPDATE concept_pages SET label = 'Confidence intervals', title = COALESCE(title, 'What is a confidence interval?')
         WHERE id = {page}"
    )
    .update()
    .await?;
    let body = with_simulation(&body);
    let slots = Json(crate::cms::extract_slots(&body));
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-1"))
        .update(values! {
            label: "Sampling distribution",
            title: "How do we get from the sampling distribution to confidence intervals?",
            body: body, draft_body: draft.as_deref().map(with_simulation), slots: slots, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
