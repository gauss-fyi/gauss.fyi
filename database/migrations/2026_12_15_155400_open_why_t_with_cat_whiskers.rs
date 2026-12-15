use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let page_id = db::query!(
        "SELECT p.id FROM concept_pages p
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'"
    )
    .scalar::<i64>()
    .await?;
    let Some(page_id) = page_id else {
        return Ok(());
    };

    for (index, (previous, label, title, body)) in STEPS.iter().copied().enumerate() {
        db::table("content_blocks")
            .filter(
                col("concept_page_id").eq(page_id)
                    & col("block_key").eq(format!("step-{}", index + 1))
                    & col("has_draft").eq(false)
                    & col("body").like(previous),
            )
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)),
                updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "When we estimate the population standard deviation from a sample,%",
        "Why use t?",
        "Are cats’ whiskers getting longer?",
        r#"{{cat}}Suppose we want to find out whether cats’ whiskers are getting longer. It’s famously hard to herd cats, let alone measure their whiskers, so we settle for small samples.

In our simulation, the mean whisker length was 7 cm ten years ago and it’s still 7 cm today. We measure one whisker on each of {{sampleSize}} randomly selected cats.

Click **Play**. Each sample that lands past the line on the right leads us to conclude that whiskers got longer. How often do we make that mistake?

{{scores}}

The dashed lines mark the middle 95% of the normal curve. Our two-sided test aims for a 5% false positive rate, with 2.5% of samples suggesting longer whiskers and 2.5% suggesting shorter ones. Either conclusion is a **Type I error**.

With five cats, we incorrectly conclude that whiskers got longer about 6% of the time when we compare **t-scores** to the normal cutoffs. Switch to **z-scores**. How close do we get to 2.5% with the very same samples?

The z-score uses the population standard deviation. In practice, we usually have to estimate it from the few cats we can get our hands on. That gives us a t-score. We use **Student’s t-distribution** to account for the uncertainty in that estimate. Try increasing the sample size and see what happens to the gap between the two rates."#,
    ),
    (
        "If we drew every possible sample of the same size%",
        "The standard error",
        "How far is our sample mean from 7 cm?",
        r#"When we draw a sample of cats, we use it to estimate both the mean whisker length and the standard deviation. We [showed here](/concepts/degrees-of-freedom/free-values#df-sample-sd) that dividing the sum of squared deviations by $n-1$ gives us an unbiased estimate of the variance. So why do we still need the t-distribution?

Even an unbiased estimate has **sampling error**. That error carries through to our estimate of the standard error.

If we drew every possible sample of the same size and plotted the mean whisker length of each, we’d get the **sampling distribution of the mean**. Its standard deviation is the **standard error**.

In our simulation, whisker lengths follow a normal distribution with a standard deviation of 1 cm. For samples of {{sampleSize}} cats, the true standard error is {{trueSE}} cm.

$$\mathrm{SE}=\frac{\sigma}{\sqrt n}$$

In practice, we substitute the sample standard deviation $s$ for $\sigma$. If we get 0.8 cm instead of 1 cm, we underestimate the standard deviation by 20%. We also underestimate the standard error by 20%.

### The same sample, measured two ways

How many standard errors is our sample mean from 7 cm? Using the true standard error gives us a **z-score**. Using the estimated standard error gives us a **t-score**.

$$z=\frac{\bar{x}-7}{1/\sqrt n}\qquad t=\frac{\bar{x}-7}{s/\sqrt n}$$

Each dot is a sample mean. Each line is a 95% confidence interval calculated using the sample standard deviation and the normal critical value of 1.96. Red intervals miss 7 cm. Look at the latest sample. How much does the score change when we use the sample standard deviation?

{{intervals}}

If we underestimate the standard error by 20%, a mean that’s two standard errors from 7 cm looks like it’s two and a half standard errors away. That’s how we can end up concluding that whiskers have gotten longer when nothing has changed."#,
    ),
    (
        "On the first page, we rejected the null hypothesis whenever our confidence interval%",
        "Critical values",
        "How does the t-distribution correct the problem?",
        r#"The z-scores follow the standard normal distribution. The t-scores follow Student’s t-distribution. On the first page, we used the **normal critical values** of $-1.96$ and $1.96$ to judge how unusual our t-scores were.

The t-distribution has more area in its tails than the standard normal distribution. The two red tails together account for our target false positive rate of 5%. The orange region on the right shows the extra chance of concluding that whiskers got longer. The one on the left shows the extra chance of concluding they got shorter.

Switch to the t critical values. How far apart do the lines have to be to leave 2.5% in each tail?

{{tails}}

We estimated one mean, so we have $n-1$ degrees of freedom. With five cats, that leaves four. The t critical value is about 2.78. With 100 cats, it’s about 1.98, almost the same as 1.96.

### Confidence intervals for mean whisker length

We can use these same critical values to calculate 95% confidence intervals. The sample mean and estimated standard error stay the same. Only the critical value changes.

$$\bar{x}\ \pm\ \text{critical value}\times\frac{s}{\sqrt n}$$

Each dot is a sample mean. Each line is a confidence interval. Red intervals miss 7 cm. An interval entirely to the right of 7 cm suggests that whiskers got longer.

{{comparison}}

The wider t intervals miss 7 cm about 5% of the time in repeated samples. As the sample size increases, we estimate the standard deviation more reliably and the two intervals become nearly identical."#,
    ),
];
