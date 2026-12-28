use laravel::db::{self, Json, Transaction, col, values};

const ORIGINAL: &str = r#"Suppose every value between 0 and 100 is equally likely. The population mean is 50 and the population standard deviation is $100/\sqrt{12}$, or about 28.87. As we increase the sample size, the sample means cluster more tightly around 50.

{{raw}}

### Put the same means on a common scale

We subtract 50 from each sample mean and divide by the standard error. This changes the center and spread of the distribution. Its shape stays the same.

{{standardized}}

### What does a z-score tell us?

A sample mean of 55 is always 5 units above the population mean. How many standard errors is that? The answer depends on the sample size.

{{score}}

When the normal approximation is good, we can use the area to the right of this z-score on the [standard normal curve](/concepts/normal-distribution) to estimate how often we’d get a sample mean of 55 or more."#;

const STANDARDIZATION: &str = r#"The basic mechanics of the central limit theorem work well enough without standardizing the sample means. For example, with large enough samples, the sampling distribution of the unstandardized means is approximately normal.

Below, we draw 100,000 independent samples from a population uniformly distributed between 0 and 100. The population mean is 50, and the population standard deviation is $100/\sqrt{12}$, or about 28.87.

{{raw}}

However, as the sample size increases and the standard error decreases, the sampling distribution becomes more and more peaked. On a fixed scale, it begins to look like a single vertical line at the population mean.

Remember, for independent observations from the same population, the variance of the sample mean is

$$\operatorname{Var}(\bar X)=\frac{\sigma^2}{n}.$$

The standard error is the square root of that variance.

$$\mathrm{SE}=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt n}.$$

As $n$ approaches infinity, the standard error approaches zero. In the limit, the sampling distribution collapses to a single point at the population mean.

Below, we plot the same 100,000 sample means, this time showing four standard errors on either side of the population mean. We’ve changed the scale of the graph. The sample means are still in their original units.

{{zoomed}}

Here is the same sampling distribution after we standardize the sample means. We subtract the population mean from each sample mean and divide by the standard error.

$$z=\frac{\bar x-\mu}{\sigma/\sqrt n}.$$

{{standardized}}

Notice that the last two graphs have the same shape. Only the units on the horizontal axis have changed.

At every sample size, the distribution of standardized sample means has a mean of 0 and a standard deviation of 1. As the sample size increases, its shape approaches that of the [standard normal distribution](/concepts/normal-distribution). This gives us a single normal curve to use for statistical inference across different sample sizes.

:::details What does a z-score tell us?

A sample mean of 55 is always 5 units above the population mean. How many standard errors is that? The answer depends on the sample size.

{{score}}

When the normal approximation is good, we can use the area to the right of this z-score on the [standard normal curve](/concepts/normal-distribution) to estimate how often we’d get a sample mean of 55 or more.

:::"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, body, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
           AND b.block_key = 'step-4' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT standardization step"))?;

    // Preserve any independent edits in the CMS.
    if body.trim() != ORIGINAL || draft.as_deref().is_some_and(|text| text.trim() != ORIGINAL) {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: STANDARDIZATION,
            draft_body: draft.map(|_| STANDARDIZATION.to_owned()),
            slots: Json(crate::cms::extract_slots(STANDARDIZATION)),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
