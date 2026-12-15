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
        "We want to estimate the average score on a statistics test.%",
        "Why use t?",
        "Why isn’t the normal distribution good enough?",
        r#"When we estimate the population standard deviation from a sample, we use Student’s t-distribution to get more accurate confidence intervals and hypothesis tests for the mean. **The difference matters most with small samples.**

When we draw a sample to estimate a population mean, we usually estimate the standard deviation from the same data. We [showed here](/concepts/degrees-of-freedom/free-values#df-sample-sd) that dividing the sum of squared deviations by the degrees of freedom, $n-1$, gives us an unbiased estimate of the variance.

So why do we still need the t-distribution?

Even an unbiased estimate of the variance has **sampling error**. That error carries through to our estimate of the standard error. If we ignore it, we reject true null hypotheses too often.

### How often will we be wrong?

Imagine a population in which heights are normally distributed with a mean of 173 cm and a standard deviation of 10 cm. We draw a random sample of {{sampleSize}} people. Using the sample standard deviation and the normal critical value of 1.96, we calculate a 95% confidence interval for the mean height.

Each dot is a sample mean. Each line is its confidence interval. If the interval misses 173 cm, we reject the null hypothesis that the population mean is 173 cm. We know that hypothesis is true, so every red line is a **Type I error**.

We should reject about 5% of the time. Click Play to see how often we actually do.

{{intervals}}

With samples of five, we reject about 12% of the time. That’s more than twice as often as we should. Try a larger sample. Why does the normal distribution work better as the sample size increases?"#,
    ),
    (
        "The **standard error (SE)** is the standard deviation%",
        "The standard error",
        "How far is our sample mean from 173 cm?",
        r#"If we drew every possible sample of the same size and plotted the mean height of each, we’d get the **sampling distribution of the mean**. Its standard deviation is the **standard error**.

We know the population standard deviation is 10 cm. For samples of {{sampleSize}} people, the true standard error is {{trueSE}} cm.

$$\mathrm{SE}=\frac{\sigma}{\sqrt n}$$

In practice, we substitute the sample standard deviation $s$ for $\sigma$. If we get 8 cm instead of 10 cm, we underestimate the standard deviation by 20%. We also underestimate the standard error by 20%.

### The same sample, measured two ways

How many standard errors is our sample mean from 173 cm? We subtract 173 from the sample mean and divide by the standard error. Using the true standard error gives us a **z-score**. Using the estimated standard error gives us a **t-score**.

$$z=\frac{\bar{x}-173}{10/\sqrt n}\qquad t=\frac{\bar{x}-173}{s/\sqrt n}$$

Start with the sample means. Switch to **z-scores**, then **t-scores**. We use the same samples throughout. The lines mark the middle 95% of the normal distribution. On the standardized scale, they’re at $-1.96$ and $1.96$. What happens to the percentage outside the lines?

{{scores}}

Dividing by a small estimate of the standard error can make an ordinary sample mean look unusually far from 173 cm. If we underestimate the standard error by 20%, a mean that’s two standard errors from 173 cm looks like it’s two and a half standard errors away.

The z-scores follow the standard normal distribution. The t-scores follow Student’s t-distribution. The bars at either end include values beyond the graph."#,
    ),
    (
        "We’re testing whether the mean score is 85.%",
        "Critical values",
        "How does the t-distribution correct the problem?",
        r#"On the first page, we rejected the null hypothesis whenever our confidence interval missed 173 cm. That’s equivalent to rejecting whenever our **t-score** fell outside the **normal critical values** of $-1.96$ and $1.96$.

The t-distribution has more area in its tails than the standard normal distribution. The two red tails together account for our target false positive rate of 5%. The orange regions show the additional probability of a false positive when we use 1.96.

Switch to the t critical values. How far apart do the lines have to be to leave 2.5% in each tail?

{{tails}}

We estimated one mean, so we have $n-1$ degrees of freedom. With five people, that leaves four. The t critical value is about 2.78. With 100 people, it’s about 1.98, almost the same as 1.96.

### Back to our height measurements

Let’s calculate both confidence intervals for each sample. The sample mean and estimated standard error stay the same. Only the critical value changes.

$$\bar{x}\ \pm\ \text{critical value}\times\frac{s}{\sqrt n}$$

{{comparison}}

The wider t intervals miss 173 cm about 5% of the time in repeated samples. As the sample size increases, we estimate the standard deviation more reliably and the two intervals become nearly identical."#,
    ),
    (
        "In this fictional trial, we’re testing a drug%",
        "A randomized trial",
        "Does the drug work?",
        r#"In a randomized trial, a false positive can change what people decide to take.

In this fictional example, we’re testing a drug for a rare skin condition that makes the palms of your hands itch every evening. The condition is harmless, but the itching can keep you awake.

The drug is supposed to shorten these episodes. It also causes dry mouth. You might be willing to put up with dry mouth for a good night’s sleep. But if the drug doesn’t work, all you get is the side effect.

Because the condition is rare, it’s hard to recruit patients. We randomly assign {{patientsPerGroup}} patients to take the drug and the same number to take a placebo. We measure how long the itching lasts each evening.

In our simulation, **the drug has no effect on itching**. In both groups, the duration of itching follows a normal distribution with a mean of 85 minutes and a standard deviation of 5 minutes.

### How often will we mistakenly conclude that the drug works?

We’re estimating a difference between two means (drug minus placebo). The true difference is zero. We estimate two group means, so we have $n-2$ degrees of freedom ({{degreesOfFreedom}}).

We calculate a 95% confidence interval using each method. Each line represents one trial. The dot shows the difference in mean minutes of itching.

- An interval entirely below zero suggests the drug helps.
- An interval entirely above zero suggests the drug makes the itching worse.

Both conclusions are false positives. With a two-sided test at $\alpha=0.05$, we’re aiming for 5% in total, with 2.5% in each direction.

{{trialControls}}

{{trialResults}}

What does it mean for a statistical test to be **well calibrated**? If we set $\alpha=0.05$ and the drug has no effect, we should get a false positive in about 5% of trials.

If our test makes an ineffective drug look helpful too often, more patients may decide to take it. They’ll still itch, and now they’ll have a dry mouth, too."#,
    ),
];
