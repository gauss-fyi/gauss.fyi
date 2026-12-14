use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    db::table("concepts")
        .filter(col("position").ge(4))
        .increment("position", 2)
        .await?;
    for (slug, title, summary, position, page, label, level, tags, steps) in [
        (
            "t-distribution",
            "What is the formula for the t-distribution?",
            "See how the degrees of freedom affect the shape of the t-distribution and compare it with the normal curve.",
            4,
            "formula",
            "Formula",
            "Beginner",
            vec!["distributions", "t-distribution"],
            FORMULA,
        ),
        (
            "why-t",
            "Why do we use the t-distribution?",
            "See how sampling error in the sample standard deviation affects confidence intervals and why we use the t-distribution to calculate them.",
            5,
            "sampling-error",
            "Sampling error",
            "Intermediate",
            vec!["inference", "t-distribution"],
            INFERENCE,
        ),
    ] {
        let concept_id: i64 = db::table("concepts")
            .insert_get_id(
                values! {
                    slug: slug, title: title, summary: summary, position: position, section_id: section_id,
                    simulations: Json(vec![page]), component: "Concepts/StudentT", level: level, tags: Json(tags),
                    created_at: laravel::now(), updated_at: laravel::now(),
                },
                "id",
            )
            .await?;
        let page_id: i64 = db::table("concept_pages")
            .insert_get_id(
                values! {
                    concept_id: concept_id, slug: page, position: 0, label: label, has_draft: false,
                    published_at: laravel::now(), created_at: laravel::now(), updated_at: laravel::now(),
                },
                "id",
            )
            .await?;
        for (index, (label, title, body)) in steps.iter().copied().enumerate() {
            db::table("content_blocks")
                .insert(values! {
                    concept_page_id: page_id, block_key: format!("step-{}", index + 1), position: index as i32,
                    label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)),
                    has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}

const FORMULA: &[(&str, &str, &str)] = &[
    (
        "Two curves",
        "The t-distribution and the normal curve",
        r#"Both curves have a peak at zero. With few degrees of freedom, the t-distribution has a lower peak and more area in the tails. That means we’re more likely to get a value far from zero.

Increase the degrees of freedom below to see the t-distribution approach the normal curve.

{{curves}}

We’ll compare the standard t-distribution with the [standard normal distribution](/concepts/normal-curve/formula) throughout this walkthrough. Both have a center of 0 and a scale of 1. A scale of 1 means we haven’t stretched or compressed either curve. For the normal curve that also means the standard deviation is 1. For the t curve the standard deviation depends on the degrees of freedom. With one or two degrees of freedom it isn’t finite."#,
    ),
    (
        "Height at a point",
        "Calculating the height of each curve",
        r#"We can put the same value of $x$ into two different density functions. The first gives us the height of the standard normal curve. The second gives us the height of the t curve with $\nu$ degrees of freedom. We read the Greek letter $\nu$ as “nu.”

$$f(x)=\frac{1}{\sqrt{2\pi}}\,e^{-x^2/2}$$

$$f_\nu(x)=\frac{\Gamma((\nu+1)/2)}{\sqrt{\nu\pi}\,\Gamma(\nu/2)}\left(1+\frac{x^2}{\nu}\right)^{-(\nu+1)/2}$$

The fraction in front of each formula is the height at zero. We’ll call those heights $C$ and $C_\nu$ for now.

Click or tap the graph to calculate both heights at the same point.

{{height}}"#,
    ),
    (
        "Distance from zero",
        "The degrees of freedom in the formula",
        r#"Both formulas start by squaring the distance from zero. We get the same height at $-2$ and $2$ because both squares equal 4.

For the normal curve we divide the square by 2 and change the sign to get the exponent of $e$. For the t curve we divide the square by the degrees of freedom and add 1. That gives us the number we’ll raise to a power.

{{distance}}

At $x=0$ the normal formula gives us $e^0$ and the t formula gives us 1 raised to a power. Both equal 1. That’s why the fraction in front determines the peak."#,
    ),
    (
        "The tails",
        "Why the t curve has heavier tails",
        r#"For a t-distribution with one degree of freedom, the exponent is $-1$. Raising a number to the power of $-1$ gives us its reciprocal. The height at $x=3$ is therefore $1/(1+3^2)$ of the peak, or 10%. The normal curve is about 1% of its peak at the same point.

For this comparison we’ll set both peaks to 1. Try increasing the degrees of freedom while keeping the distance from zero at 3.

{{tails}}

The normal height decreases exponentially as $x^2$ increases. The t height decreases as a negative power of $1+x^2/\nu$. For any fixed number of degrees of freedom, the normal height eventually decreases much faster.

As we increase $\nu$, the base $1+x^2/\nu$ gets closer to 1 and the exponent becomes more negative. Together those changes bring the t height closer to $e^{-x^2/2}$ at each fixed value of $x$ when we set both peaks to 1."#,
    ),
    (
        "The normalizing constant",
        "Making the area under each curve equal to 1",
        r#"Let’s leave off the fractions in front of the two formulas. Now both curves have a height of 1 at zero. The t curve has more area under it, so we have to reduce its heights by a larger proportion.

{{scale}}

The normal curve needs the same multiplier every time. The t multiplier depends on the degrees of freedom. We call the multiplier the **normalizing constant**. The gamma function $\Gamma$ lets us calculate it, including when its inputs are half integers. For a positive integer $k$, $\Gamma(k)=(k-1)!$."#,
    ),
    (
        "Tail probabilities",
        "Comparing probabilities in the tails",
        r#"A height tells us the density at one point. To find the probability of a value at least that far from zero in either direction, we need the area in both tails.

{{probability}}

About 5% of a standard normal distribution lies beyond $-1.96$ and $1.96$ combined. With four degrees of freedom the t-distribution has more than twice that much probability there. The curves can look close together even when the tail probabilities differ appreciably."#,
    ),
    (
        "Likelihood",
        "How much does a distant observation count?",
        r#"We can also evaluate the curve height at a fixed observation as we vary the center. That height is the likelihood for each proposed center. We’ll keep the scale at 1 and use the same observation, $x=0$, for both models.

{{likelihood}}

When the center coincides with our observation, the likelihood is at its maximum for each model. Compare each likelihood with its own maximum as we move the center away. A distant observation can count much more strongly against a proposed center under a normal model.

The t-distribution also comes up when we estimate the mean of a **normal** population. [Why do we use the t-distribution?](/concepts/why-t/sampling-error)"#,
    ),
];

const INFERENCE: &[(&str, &str, &str)] = &[
    (
        "Sampling error",
        "An unbiased variance estimate can still be far off",
        r#"In the [degrees of freedom walkthrough](/concepts/degrees-of-freedom/free-values#variance-bias) we used one degree of freedom to estimate the mean. Dividing the sum of squared deviations by the remaining $n-1$ degrees of freedom gives us an unbiased estimate of the population variance.

$$s^2=\frac{\sum_{i=1}^n(x_i-\bar x)^2}{n-1}$$

Unbiased means we get the right answer **on average**. How far off might we be in any one sample?

We’ll draw independent observations from a normal population with a mean of 0 and a variance of 1. Each dot represents the variance of one sample. Compare samples of 5 with samples of 50.

{{experiment}}

Drawing more samples lets us see how much the estimates vary. Increasing the number of observations in each sample reduces that variation."#,
    ),
    (
        "The standard error",
        "Estimating the standard error of the mean",
        r#"If we know the population standard deviation $\sigma$, we know how much the sample mean varies from sample to sample. Its standard error is $\sigma/\sqrt n$.

We usually have to estimate $\sigma$ using the sample standard deviation $s$. Even with the correction for degrees of freedom, some samples give us an $s$ that’s too small and others give us one that’s too large.

{{experiment}}

When we underestimate the standard deviation by half, we underestimate the standard error by half too. The same difference between the sample mean and the population mean now looks twice as large in standard errors."#,
    ),
    (
        "From z to t",
        "Measuring the same difference in standard errors",
        r#"We can express the difference between our sample mean and the population mean in standard errors. With the true standard error we get a z-score. With the estimated standard error we get a t statistic.

$$z=\frac{\bar x-\mu}{\sigma/\sqrt n}\qquad t=\frac{\bar x-\mu}{s/\sqrt n}$$

For each sample we’ll calculate both. The numerator stays the same. Only the denominator changes.

{{experiment}}

A small denominator can make $t$ very large in either direction. A large denominator brings it closer to zero. Dividing by half the true standard error doubles the statistic, whereas dividing by twice the true standard error only halves it.

For independent observations from a normal population, these t statistics follow a [t-distribution](/concepts/t-distribution/formula) with $n-1$ degrees of freedom. Our original observations are still normally distributed."#,
    ),
    (
        "The multiplier",
        "Leaving 5% in the two tails",
        r#"For a standard normal distribution, about 95% of the values fall between $-1.96$ and $1.96$. We need a wider interval to include 95% of the t-distribution.

{{experiment}}

We choose the multiplier that leaves 2.5% in each tail. With fewer degrees of freedom the estimate of the standard error varies more, so we need a larger multiplier. With more observations the multiplier approaches 1.96."#,
    ),
    (
        "Confidence intervals",
        "Comparing normal and t confidence intervals",
        r#"Let’s calculate two confidence intervals for each sample. We use the same sample mean and the same estimated standard error in both. We change only the multiplier.

$$\bar x \ \pm\ \text{multiplier}\times\frac{s}{\sqrt n}$$

An interval contains the population mean exactly when the absolute value of our t statistic is no larger than the multiplier. That is why we choose the multiplier for the middle 95% of the t-distribution.

{{experiment}}

The t multiplier gives us wider intervals to account for the uncertainty in the estimated standard error. Over many samples from our normal population, about 95% of these intervals contain the true mean. Any one interval can still miss it."#,
    ),
];
