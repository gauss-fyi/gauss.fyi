use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'"
    )
    .scalar::<i64>()
    .await?
    else {
        return Ok(());
    };
    for &(key, label, title, body) in STEPS {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "step-1",
        "Sampling distribution",
        r#"Using the sampling distribution to construct a confidence interval"#,
        r#"When we take a random sample from a population, we draw one mean from its sampling distribution. The sampling distribution contains all the sample means of all possible samples of a specific size.  When the sampling distribution is approximately normal, we can use the normal curve to quantify how uncertain we are about a sample mean. [Learn more about sampling distributions here](/concepts/sampling-distribution/sample-means).

In our explainer on sampling distributions, we used the example of a village of cats, where we want to estimate how far the average cat travels each day. This example is inspired by [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc). All cats in this village roam outside. Some don’t go far, while others routinely take long journeys.

Below, we draw {{drawCount}} samples of size {{sampleSize}} from our simulated population and plot the sample means using a histogram. This is an approximation of the population's sampling distribution. The bar above the histogram shows the middle 95% of our simulated sample means.

{{population}}

{{samples}}

### The middle 95% of the simulated sample means

To find the middle 95% of the sampling distribution, we sort the {{drawCount}} sample means from smallest to largest. We set aside the lowest {{tail95}} and the highest {{tail95}} means. The remaining sample means account for the middle 95% of the sample means.

The middle 95% of our sample means fall between {{lower95}} and {{upper95}}.

This range tells us where we’d expect the middle 95% of sample means to fall if we knew the population. A confidence interval goes the other way. We use one sample to estimate a range of plausible values for the population mean.

Try changing the sample size above. You will see that the range widens when you make the sample size smaller and narrows when you make it larger. Larger sample sizes yield narrower confidence intervals.

### The standard deviation of the sampling distribution

Look what happens if we divide the width of this range by 4:

{{width}} ÷ 4 ≈ **{{quarterWidth}}**

The standard deviation of the sampling distribution in our simulation is **{{sd}}**.

This is not a coincidence. The middle 95% of the normal distribution spans about four standard deviations, two on each side of the mean. When the sampling distribution is approximately normal, dividing the width of the interval by 4 gives us a close estimate of the standard deviation.

The standard deviation of the sampling distribution has a special name, the standard error.

On the next page, we will walk through how to use a sample mean and the standard error to construct confidence intervals."#,
    ),
    (
        "step-2",
        "Confidence intervals",
        r#"Using the standard error of a sample to construct confidence intervals"#,
        r#"On the last page, we simulated a sampling distribution of sample means and found the middle 95% of those means. Here, we will demonstrate how to use the estimated standard error of the mean and Student’s $t$-distribution to construct confidence intervals at different confidence levels.

### Take a sample to estimate the population mean and standard deviation

If we take a random sample from a population, we can estimate the population mean and standard deviation using the sample. Click "Draw Sample" below to draw a sample of size {{sampleSize}} from our population. We will use this sample size to calculate degrees of freedom for the t-distribution throughout this page.

{{sample}}

{{statistics}}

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

### Student’s t-distribution

Because we estimated the population standard deviation from our sample, we use Student’s $t$-distribution with $n-1$ degrees of freedom to account for that extra uncertainty.

The values on the horizontal axis are $t$-scores. They tell us how many estimated standard errors the sample mean is above or below the population mean.

{{studentReference}}

With {{df}} degrees of freedom, **{{withinTwo}}** of the area under the curve falls between $-2$ and $2$.

By convention, people tend to report confidence intervals with round numbers (e.g., 95%). Below we show how to report confidence intervals at different confidence levels using the $t$-distribution.

### Use the standard error to calculate a confidence interval

{{confidenceLevel}}

With {{df}} degrees of freedom, the critical value $t^*$ for a {{level}}% confidence interval is **{{criticalValue}}**. We identify interval boundaries $\pm${{criticalValue}} estimated standard errors in each direction of our sample mean, {{sampleMean}}.

{{estimatedCurve}}

{{calculation}}

Here, the {{level}}% confidence interval is ({{lowerBound}}, {{upperBound}}).

### Interpretation

Confidence intervals are often misinterpreted. We don’t mean that there’s a {{level}}% chance that the population mean falls between {{lowerBound}} and {{upperBound}}. The population mean is fixed. It’s our sample mean and the endpoints of our interval that change from sample to sample.

If we repeatedly drew random samples of size {{sampleSize}} from the population and constructed a confidence interval the same way each time, we’d expect about {{level}}% of those intervals to contain the population mean.

### Quantifying uncertainty

Confidence intervals give us a way to quantify uncertainty. The range of a confidence interval gives us a reasonable guess of roughly where the true population mean may fall.

In our simulation, every cat has an equal probability of selection on each draw. If some members of a population have a higher probability of being selected than others, the sample mean can be biased. For example, if we’re more likely to spot cats that travel farther, we may overestimate how far the average cat travels. Large sample sizes do not fix this issue. They just provide narrower intervals around a biased mean."#,
    ),
];
