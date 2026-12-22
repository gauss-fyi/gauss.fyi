use laravel::db::{self, Json, Transaction, col, values};

const PROPERTIES: &str = r#"On the [last page](/concepts/confidence-intervals#sampling-distribution), we calculated a mean for each sample. Now we’ll construct a confidence interval around each sample mean and count how often those intervals contain the population mean.

This time, we draw independent observations from a [normal population](/concepts/normal-distribution). For a 95% confidence interval, we use the 2.5th and 97.5th percentiles of the [$t$-distribution](/concepts/t-distribution) with $n-1$ degrees of freedom, where $n$ is the sample size. We multiply each value by the estimated standard error and add the result to the sample mean to get the lower and upper bounds.

The **test statistic** tells us how many estimated standard errors the sample mean is above or below the population mean. When it falls outside those two cutoffs, the interval misses the population mean. We’ve marked those intervals and their test statistics in red.

{{normalCoverage}}

Here, the test statistics follow the $t$-distribution even with samples of size 5. Over many samples, about 2.5% fall below the lower cutoff and 2.5% above the upper cutoff. That leaves about 95% of the intervals containing the population mean. We call this proportion **coverage**.

With small samples from a [skewed population](/concepts/when-the-clt-fails#skewed-populations), coverage can fall below 95%.

On the [next page](/concepts/confidence-intervals#constructing-intervals), we’ll use a single sample to construct a confidence interval."#;

fn construction(body: &str) -> laravel::Result<String> {
    let (_, steps) = body
        .split_once("### Take a sample to estimate the population mean and standard deviation")
        .ok_or_else(|| std::io::Error::other("Missing confidence interval construction steps"))?;
    let intro = "On the [last page](/concepts/confidence-intervals#interval-properties), we constructed up to 10,000 confidence intervals. In practice, we usually have just one sample.";
    let steps = steps.replace(
        "What we do with confidence intervals is provide one interval from a process that, if repeated with samples of size {{sampleSize}}, would produce intervals containing the true population mean about {{level}}% of the time.",
        "This is one interval from a process designed to include the population mean {{level}}% of the time. As we saw on the [last page](/concepts/confidence-intervals#interval-properties), the actual coverage depends on the population and the sample size.",
    );
    let steps = match steps
        .split_once("### Quantifying uncertainty")
        .and_then(|(before, rest)| Some((before, rest.split_once("### Interpretation")?)))
    {
        Some((before, (bias, interpretation))) => {
            let bias = bias.trim().strip_prefix("Confidence intervals give us a way to quantify uncertainty. The range of a confidence interval gives us a reasonable guess of roughly where the true population mean may fall.\n\n").unwrap_or(bias.trim());
            format!(
                "{before}:::details What if some observations are more likely to be sampled than others?\n\n{bias}\n\n:::\n\n### Interpretation{interpretation}"
            )
        }
        _ => steps,
    };
    Ok(format!(
        "{intro}\n\n### Take a sample to estimate the population mean and standard deviation{steps}"
    ))
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((page, body, draft)) = db::query!(
        "SELECT b.concept_page_id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = construction(&body)?;
    let draft = draft.as_deref().map(construction).transpose()?;
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-2"))
        .update(values! {
            block_key: "step-3", position: 2, label: "Constructing intervals",
            slots: Json(crate::cms::extract_slots(&body)), body: body, draft_body: draft,
            updated_at: laravel::now(),
        })
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-2", position: 1,
            label: "Interval properties", title: "How often do confidence intervals contain the population mean?",
            body: PROPERTIES, slots: Json(crate::cms::extract_slots(PROPERTIES)),
            created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    let old = "On the [next page](/concepts/confidence-intervals#confidence-intervals), we will walk through how to use a sample mean and the standard error to construct confidence intervals.";
    let new = "On the [next page](/concepts/confidence-intervals#interval-properties), we’ll see how often confidence intervals contain the population mean.";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET body = replace(body, {old}, {new}),
         draft_body = replace(draft_body, {old}, {new}), updated_at = {now}
         WHERE concept_page_id = {page} AND block_key = 'step-1'"
    )
    .update()
    .await?;
    Ok(())
}
