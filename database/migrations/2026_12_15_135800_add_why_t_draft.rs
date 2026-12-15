use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    let slug = "why-t-draft";
    let title = "Why do we use Student’s t-distribution instead of the normal distribution? (Draft)";
    let summary = "See how estimating the standard error affects how often we draw the wrong conclusion.";
    let position = 99;
    let page = "sampling-error";
    let label = "Four-step draft";
    let level = "Intermediate";
    let tags = vec!["t-distribution"];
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
    for (index, (label, title, body)) in STEPS.iter().copied().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page_id, block_key: format!("step-{}", index + 1), position: index as i32,
                label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)),
                has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str)] = &[
    (
        "Sample means",
        "How often will the sample mean fall between the two lines?",
        r#"We want to estimate the average score on a statistics test. Let’s start with a population of students whose scores follow a normal distribution with a mean of 85 and a standard deviation of 5.

Now we randomly sample {{sampleSize}} students, calculate their mean score, and plot it below. Each time we do this, we get another point in the **sampling distribution of the mean**.

The curve shows the distribution we expect. The two lines mark the middle 95%. Try a few samples, then click Play to see how close the percentage gets to 95%.

{{means}}

Try a larger sample. The lines move closer to 85. What happens to the percentage of sample means between them?

There’s just one catch. We used the population standard deviation to draw those lines. We almost never know it."#,
    ),
    (
        "Estimating the standard error",
        "What if we estimate the standard error?",
        r#"The **standard error (SE)** is the standard deviation of the sampling distribution of the mean. It tells us how much the sample mean varies from sample to sample.

$$\mathrm{SE}=\frac{\sigma}{\sqrt n}$$

When we don’t know the population standard deviation $\sigma$, we use the sample standard deviation $s$. Dividing the sum of squared deviations by $n-1$ gives us an unbiased [estimate of the variance](/concepts/degrees-of-freedom/free-values#df-sample-sd), but any one estimate can still be off.

If we get a sample standard deviation of 4 when the true value is 5, we underestimate the standard deviation by 20%. We also underestimate the standard error by 20%.

How many standard errors is our sample mean from 85? With the true standard deviation, we get a **z-score**. With the sample standard deviation, we get a **t-score**.

$$z=\frac{\bar{x}-85}{5/\sqrt{n}}\qquad t=\frac{\bar{x}-85}{s/\sqrt{n}}$$

The lines from the last page are now at $-1.96$ and $1.96$ standard errors. Switch from **Known SD** to **Estimated SD**. We’ll keep the same samples and the same two lines. Do 95% of the scores still fall between them? The bars at either end include scores beyond the graph.

{{scores}}

When we underestimate the standard error by 20%, a difference of two standard errors looks like a difference of two and a half."#,
    ),
    (
        "The extra mistakes",
        "Where do the extra mistakes come from?",
        r#"We’re testing whether the mean score is 85. If our test statistic falls outside the two lines, we reject that hypothesis. We know the mean is 85, so every rejection is a **false positive**.

The z-scores follow the standard normal distribution. The t-scores follow **Student’s t-distribution** with $n-1$ degrees of freedom. A t-score falls outside the normal **critical values** (the $\pm 1.96$ cutoffs) more than 5% of the time.

{{tails}}

The two red tails together account for 5% of samples. The orange regions show the extra false positives we get when we use the normal critical values. To leave 2.5% in each tail, we have to move the lines farther apart. Switch to the **t critical values** and see which scores change our decision.

Increase the degrees of freedom. How much difference does the choice of critical values make now?"#,
    ),
    (
        "A school experiment",
        "Should the school change its curriculum?",
        r#"Imagine a randomized experiment of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. At the end of the year, students take a test graded out of 100.

Now, imagine the two curricula are equally effective. How often will we conclude that one is better than the other?

Below, we can simulate up to a million repetitions of this experiment. The true mean score in both groups is 85, meaning the treatment effect is 0. The true standard deviation is 5.

We assign {{studentsPerGroup}} students to each curriculum. If the 95% confidence interval for the difference in mean scores excludes zero, we conclude that the two curricula produce different mean scores. In this experiment, that’s a false positive (a "Type I error").

Both methods use the same estimated standard error. We estimate two means, one for each curriculum. That leaves us with $n-2$ degrees of freedom, or {{degreesOfFreedom}}.

With $\alpha=0.05$, we’re aiming for a false positive rate of 5%. How close does each method get?

{{trialControls}}

Each line represents one experiment. The dot is the difference in mean scores between the treatment and control groups.

{{trialResults}}"#,
    ),
];
