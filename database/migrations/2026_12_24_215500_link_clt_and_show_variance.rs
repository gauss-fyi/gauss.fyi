use laravel::db::{self, Transaction};

const CLT: &str = "[central limit theorem](/concepts/central-limit-theorem)";

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    // Keep the equation and the author's explanation on either side of the plot.
    let equation = r"$$\operatorname{Var}(\bar X)=\frac{\sigma^2}{n}.$$";
    let plot = format!("{equation}\n\n{{{{variance}}}}");
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {equation}, {plot}),
            draft_body = replace(b.draft_body, {equation}, {plot}),
            slots = '[\"variance\"]'::jsonb, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'central-limit-theorem'
           AND p.slug = 'sample-means' AND b.block_key = 'step-5'
           AND b.slots::jsonb = '[]'::jsonb AND strpos(b.body, {equation}) > 0
           AND (b.draft_body IS NULL OR strpos(b.draft_body, {equation}) > 0)"
    )
    .update()
    .await?;

    for (lesson, key, original, replacement) in [
        (
            "sampling-distribution",
            "step-3",
            "especially with larger samples. We'll discuss this on the next page.",
            "especially with larger samples. The {clt} explains why. We'll discuss this on the next page.",
        ),
        (
            "sampling-distribution",
            "step-normal-approximation",
            "With large enough samples, the sampling distribution of the mean approximates the normal curve.",
            "Because of the {clt}, the sampling distribution of the mean approximates the normal curve for large enough samples.",
        ),
        (
            "sampling-distribution",
            "step-quantifying-uncertainty",
            "When the sampling distribution of the mean is approximately normal,",
            "Because of the {clt}, the sampling distribution of the mean is approximately normal for large enough samples. When this approximation holds,",
        ),
        (
            "normal-distribution",
            "step-1",
            "As the sample size grows, this distribution [often looks more and more like the normal curve]",
            "Because of the {clt}, this distribution [often looks more and more like the normal curve as the sample size grows]",
        ),
        (
            "confidence-intervals",
            "step-1",
            "When the sampling distribution is approximately normal, we can use the normal curve to quantify how uncertain we are about a sample mean.",
            "Because of the {clt}, we can use the normal curve to quantify how uncertain we are about a sample mean when the sample is large enough and the population has finite, positive variance.",
        ),
        (
            "confidence-intervals",
            "step-2",
            "we used simulation to illustrate how the sample means of the sampling distribution approximate a normal distribution.",
            "we used simulation to illustrate how the sampling distribution of the mean approaches a normal distribution as sample size increases. The {clt} explains why.",
        ),
        // The earlier averages walkthrough is still available from saved links.
        (
            "sampling-distributions",
            "step-4",
            "Because the sample mean is a rescaled sum of independent draws, its distribution approaches a normal distribution",
            "The sample mean is a rescaled sum of independent draws. Because of the {clt}, its distribution approaches a normal distribution",
        ),
        (
            "sampling-distributions",
            "step-6",
            "closer to a normal curve even when the population is far from normal.",
            "closer to a normal curve even when the population is far from normal. The {clt} explains why the shape approaches normality.",
        ),
        (
            "sampling-distributions",
            "step-7",
            "That convergence to a normal shape is the central limit theorem.",
            "That convergence to a normal shape is the {clt}.",
        ),
        (
            "sampling-distributions",
            "step-9",
            "As $n$ increases the points move closer to the line for every population.",
            "Because of the {clt}, the points move closer to the line as $n$ increases for each population shown here.",
        ),
        (
            "sampling-distributions",
            "step-11",
            r"For a large enough $n$ the sampling distribution of $\bar{x}$ is close to normal",
            r"Because of the {clt}, for a large enough $n$ the sampling distribution of $\bar{x}$ is close to normal",
        ),
        (
            "sampling-distributions",
            "step-12",
            r"the sampling distribution of $\bar{x}$ is close to normal and that",
            r"the sampling distribution of $\bar{x}$ is [close to normal](/concepts/central-limit-theorem) and that",
        ),
    ] {
        let linked = replacement.replace("{clt}", CLT);
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {original}, {linked}),
                draft_body = replace(b.draft_body, {original}, {linked}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = {lesson} AND b.block_key = {key}
               AND (strpos(b.body, {original}) > 0 OR strpos(b.draft_body, {original}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
