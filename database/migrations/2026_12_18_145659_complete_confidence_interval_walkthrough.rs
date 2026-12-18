use laravel::db::{self, Json, Transaction, col, values};

const INTERVALS: &str = r#"On the last page, we simulated a sampling distribution of sample means and found the middle 95% of those means. Here, we will demonstrate how to use the estimated standard error of the mean and the normal curve to construct confidence intervals at different confidence levels.

### The standard normal curve

The standard normal curve has a mean of 0 and a standard deviation of 1. The values on the horizontal axis are z-scores.

Because the normal distribution is a probability distribution, we can calculate the area under the curve between any two points. Here, we do it within 1, 2, and 3 standard deviations of the mean.

{{standardNormal}}

* About 68% of the normal curve's probability mass falls within 1 standard deviation of the mean.
* About 95% falls within 2 standard deviations.
* About 99.7% falls within 3 standard deviations.

### Take a sample to estimate the population mean and standard deviation

If we take a random sample from a population, we can estimate the population mean and standard deviation using the sample. Click "Draw Sample" below to draw a sample of size {{sampleSize}} from our population.

{{sample}}

{{statistics}}

Note that we calculate the sample standard deviation using $n-1$ degrees of freedom. [Read here for why.](/concepts/degrees-of-freedom/free-values#variance-bias)

### Estimate the standard deviation of the sampling distribution, or standard error

If we want to create a confidence interval, we need the standard deviation of the **sampling distribution** of the mean. We can estimate the standard error by dividing our sample SD by the square root of the sample size.

{{standardError}}

:::details Why do we divide the SD by the square root of the sample size?

Because we sample the cats independently, the variance of the sum of their distances is the sum of their variances. Each distance has variance $\sigma^2$, so the sum has variance $n\times\sigma^2$.

To calculate the mean of a sample, we divide the sum of the distances travelled by $n$. The corresponding calculation for the variance has to divide by $n^2$.

$$\mathrm{Var}(\bar X)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}{n}$$

The standard error is the square root of the variance.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt n}$$

:::

### Use the standard error to calculate a confidence interval

When the sampling distribution is approximately normal, we can use the estimated standard error to draw an approximate confidence interval around our sample mean, {{sampleMean}}.

{{estimatedCurve}}

Two standard errors on either side of our sample mean give us a little more than 95% of the area under this curve. For 95%, we need about 1.96 standard errors on each side. We call that number the critical value, $z^*$.

{{calculation}}

Here, the {{level}}% confidence interval is ({{lowerBound}}, {{upperBound}}).

### Interpretation

Confidence intervals are often misinterpreted. We don’t mean that there’s a {{level}}% chance that the population mean falls between {{lowerBound}} and {{upperBound}}. The population mean is fixed. It’s our sample mean and the endpoints of our interval that change from sample to sample.

If we repeatedly drew random samples of size {{sampleSize}} from the population and constructed a confidence interval the same way each time, we’d expect about {{level}}% of those intervals to contain the population mean, provided the normal approximation works well.

With small samples, our estimate of the standard error can be far enough off that these intervals miss the population mean too often. For samples from a normal population, Student’s $t$-distribution accounts for that extra uncertainty.

### Quantifying uncertainty

Confidence intervals give us a way to quantify uncertainty. The range of a confidence interval gives us a reasonable guess of roughly where the true population mean may fall.

In our simulation, every cat has an equal probability of selection on each draw. If some members of a population have a higher probability of being selected than others, the sample mean can be biased. For example, if we’re more likely to spot cats that travel farther, we may overestimate how far the average cat travels. A larger sample can give us a narrower interval without correcting that bias."#;

fn clarify_range(body: &str) -> String {
    body.replace("plot the means of the sample using a histogram", "plot the sample means using a histogram")
        .replace("### Constructing a confidence interval using the simulated sampling distribution", "### The middle 95% of the simulated sample means")
        .replace("### Constructing a confidence interval\n", "### The middle 95% of the simulated sample means\n")
        .replace("account for middle 95%", "account for the middle 95%")
        .replace("This is a confidence interval.", "This range tells us where we’d expect the middle 95% of sample means to fall if we knew the population. A confidence interval goes the other way. We use one sample to estimate a range of plausible values for the population mean.")
        .replace("width of our confidence interval by 4", "width of this range by 4")
        .replace("Because the sampling distribution is normally distributed, dividing", "When the sampling distribution is approximately normal, dividing")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, page_id, title, body, draft)) = db::query!(
        "SELECT b.id, p.id, b.title, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, i64, String, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = clarify_range(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            title: title.replace("constuct", "construct"),
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(clarify_range),
            updated_at: laravel::now(),
        })
        .await?;

    db::table("content_blocks")
        .filter(
            col("concept_page_id").eq(page_id)
                & col("block_key").eq("step-2")
                & col("has_draft").eq(false)
                & (col("body").eq("") | col("body").like("%[[ standard normal curve w/ +/- 1,2,3%")),
        )
        .update(values! {
            label: "Confidence intervals",
            title: "Using the standard error of a sample to construct confidence intervals",
            slots: Json(crate::cms::extract_slots(INTERVALS)),
            body: INTERVALS,
            updated_at: laravel::now(),
        })
        .await?;

    db::query!(
        "DELETE FROM content_blocks WHERE concept_page_id = {page_id} AND block_key = 'step-3'
        AND NOT has_draft AND draft_body IS NULL AND body IN ('', 'test')"
    )
    .delete()
    .await?;
    Ok(())
}
