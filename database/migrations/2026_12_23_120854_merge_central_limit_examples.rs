use laravel::db::{self, Json, Transaction, values};

const STEPS: &[(&str, &str, &str)] = &[
    (
        "How large of samples?",
        "How large a sample do we need?",
        r#"We can take 10,000 samples of size 2 or 10,000 samples of size 100. In both cases we have 10,000 sample means to plot. What difference does the number of observations in each sample make?

About 95% of the standard normal distribution lies between $-1.96$ and $1.96$, with about 2.5% in each tail. How close are the percentages for our standardized sample means?

{{experiment}}

The Central Limit Theorem gives us no single sample size at which the approximation is good enough. How close we need to get depends in part on what we want to calculate. The middle of the distribution can look quite close to the normal curve while the tails still differ.

:::details Can a sample of 1,000 still be too small?

Suppose an event occurs independently with probability 0.001 on each trial. We record a 1 when it occurs and a 0 otherwise. The sample mean is the proportion of trials in which the event occurs.

In 1,000 trials we expect one occurrence, but the probability of observing none is $0.999^{1000}$, or about 37%. Dividing each count by the sample size changes the scale but leaves the shape unchanged.

{{rare}}

:::"#,
    ),
    (
        "Population shape",
        "How does the shape of the population affect the sampling distribution?",
        r#"If we sample independently from a normal population, the sample mean has a normal distribution at every sample size. How well does the normal curve fit when we start with a different population?

{{shapes}}

Some populations give a good approximation even with small samples. With a highly skewed population we may need many more observations. For independent draws from the same population with finite, nonzero variance, the distribution of standardized sample means approaches the standard normal distribution as the sample size increases.

:::details What happens when we also estimate the standard error?

In our [confidence interval example](/concepts/confidence-intervals#sampling-distribution), a few cats traveled much farther than the rest. We draw 100,000 samples from this population. With the true standard error, we can compare the standardized sample means to the standard normal distribution.

{{village}}

With the estimated standard error, we use the same samples to construct 95% confidence intervals. Small samples that miss the longest distances tend to have both a low mean and a small standard deviation. The resulting intervals can be too low and too narrow.

:::"#,
    ),
    (
        "Why standard normal?",
        "Why do we standardize the sample means?",
        r#"Suppose every value between 0 and 100 is equally likely. The population mean is 50 and the population standard deviation is $100/\sqrt{12}$, or about 28.87. As we increase the sample size, the sample means cluster more tightly around 50.

{{raw}}

### Put the same means on a common scale

We subtract 50 from each sample mean and divide by the standard error. This changes the center and spread of the distribution. Its shape stays the same.

{{standardized}}

### What does a z-score tell us?

A sample mean of 55 is always 5 units above the population mean. How many standard errors is that? The answer depends on the sample size.

{{score}}

When the normal approximation is good, we can use the area to the right of this z-score on the [standard normal curve](/concepts/normal-distribution) to estimate how often we’d get a sample mean of 55 or more."#,
    ),
    (
        "Why finite variance?",
        "Why does the Central Limit Theorem require finite variance?",
        r#"For independent observations from the same population with finite variance, the variance of the sample mean is

$$\operatorname{Var}(\bar X)=\frac{\sigma^2}{n}.$$

If we quadruple the sample size, the standard error falls by half. If the population variance is infinite, we have no finite standard error to divide by.

### What if we keep averaging anyway?

The standard [Cauchy distribution](/concepts/cauchy-distribution) has a median of zero. It has neither a population mean nor a finite variance. Half its values fall between $-1$ and $1$. How often does the mean of 10,000 independent observations fall in that same range?

{{cauchy}}

The mean of any number of independent standard Cauchy observations has exactly the same distribution as a single observation. A single extreme value can still shift the average substantially. Even with 10,000 observations per sample, only about half the means fall between $-1$ and $1$.

With a skewed population of finite variance, the normal approximation may improve slowly. With the Cauchy distribution, it never improves."#,
    ),
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let page = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'"
    )
    .select_one_as::<(i64,)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing central limit theorem lesson"))?
    .0;
    let now = laravel::now();
    for (index, &(label, title, body)) in STEPS.iter().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page, block_key: format!("step-{}", index + 2), position: (index + 1) as i32,
                label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)),
                has_draft: false, created_at: &now, updated_at: &now,
            })
            .await?;
    }

    // Keep the original records for saved explorations and their revision history.
    db::query!(
        "INSERT INTO content_blocks (concept_page_id, block_key, position, label, title, body, slots, has_draft, created_at, updated_at)
         SELECT {page}, 'step-6', 5, b.label, b.title, b.body, b.slots, false, {now}, {now}
         FROM content_blocks b JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'when-the-clt-fails' AND p.slug = 'examples' AND b.block_key = 'step-3'"
    ).update().await?;

    let old = "/concepts/when-the-clt-fails#skewed-populations";
    let new = "/concepts/central-limit-theorem#population-shape";
    db::query!(
        "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
         draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'confidence-intervals'
         AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
    )
    .update()
    .await?;
    Ok(())
}
