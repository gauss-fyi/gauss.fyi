use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let opening = OPENING;
    let previous = format!("{PREVIOUS}\n\n{OLD_SIMULATION}");
    let seeded = format!("{SEEDED}\n\n{OLD_SIMULATION}");
    db::query!(
        "UPDATE content_blocks SET body = {opening}, updated_at = {now},
            label = CASE WHEN label = 'A small randomized trial' THEN 'A small experiment' ELSE label END,
            title = CASE WHEN title = 'Student’s t-distribution can make statistical inference more accurate'
                THEN 'Demonstrating uncertainty in small samples with an experiment' ELSE title END
         WHERE block_key = 'clinical-trial' AND has_draft = false AND body IN ({previous}, {seeded})
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;

    let ending = ENDING;
    db::query!(
        "UPDATE content_blocks SET body = body || {ending}, updated_at = {now}
         WHERE block_key = 'step-5' AND has_draft = false AND body LIKE '%Any one interval can still miss it.'
           AND concept_page_id IN (
               SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
               WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
           )"
    )
    .update()
    .await?;
    Ok(())
}

const OPENING: &str = r#"Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. At the end of the year, they take a test graded out of 100.

Now, imagine the two curricula are equally effective. How often will we conclude that one is better than the other?

Below, we can simulate up to a million repetitions of this experiment. The true mean score in both groups is 85, meaning the treatment effect is 0. The true standard deviation is 5.

We assign {{studentsPerGroup}} students to each curriculum. If the 95% confidence interval for the difference in mean scores excludes zero, we conclude that the two curricula produce different mean scores. In this experiment, that’s a false positive (a **Type I error**).

With $\alpha=0.05$, we’re aiming for a false positive rate of 5%. How close does each method get?

{{trialControls}}

Each line represents one trial. The dot is the difference in mean scores between the treatment and control groups.

{{trialResults}}

Try increasing the number of students per experiment. What happens to the gap between the two false positive rates?

Why does this happen?"#;

const ENDING: &str = r#"

### Why did the tests disagree in our experiment?

In the school experiment, we estimated two means, one for each curriculum. That left us with $n-2$ degrees of freedom, where $n$ is the total number of students.

Both methods used the same estimated standard error for the difference in means. With ten students, the t multiplier is 2.306, compared with 1.96 for the normal distribution. The wider t intervals include zero more often, so we make fewer Type I errors. As we add students, the t multiplier gets closer to 1.96 and the gap between the false positive rates narrows."#;

const PREVIOUS: &str = r#"Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. At the end of the year the take a test graded out of 100.

Now, imagine the new curriculum is no better than the old one.

Below, we can simulate up to a million repetitions of this experiment. The true mean score in both groups is 85, meaning the treatment effect is 0. The true standard deviation is 5. With $\alpha=0.05$, we expect false positives, where we incorrectly reject the null hypothesis that the two curricula are equal, about 5% of the time.

We assign {{studentsPerGroup}} students to each curriculum. If our 95% confidence interval for that difference excludes zero, and we assume one curriculum is better than the other, we've made a mistake (technically, a "Type 1" error). How close does each method get to 5%?"#;

const SEEDED: &str = r#"We use Student’s t-distribution when making inferences about means because it accounts for the uncertainty that comes from estimating the standard error. We’ll explain the mathematical reasons why later.

Let's first demonstrate the problem with using the normal distribution when we estimate the standard error from a small sample.

### Simulating Sampling Uncertainty: Student's T vs. Normal Distribution

Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. The school makes sure that neither students nor instructors share notes or otherwise allow “cross-contamination” between groups. (This is imaginary, after all.)

Now, imagine the new curriculum is equal in quality to the old one and we accurately measure student learning on a scale of 0 to 100. The true mean score in both groups is 85. The true standard deviation is 5.

Below, we can simulate up to a million repetitions of this trial. With $\alpha=0.05$, we expect false positives about 5% of the time. That is, we’ll incorrectly reject the null hypothesis that the two curricula produce the same mean score about 5% of the time.

We assign {{studentsPerGroup}} students to each curriculum. We subtract the mean score under the existing curriculum from the mean score under the new one. If our 95% confidence interval for that difference excludes zero, we’ve made a **Type I error**. How close does each method get to 5%?"#;

const OLD_SIMULATION: &str = r#"{{trialControls}}

Each line represents one trial. The dot is the difference in mean scores between the treatment and control groups.

{{trialResults}}

### Why do the tests disagree?

We draw independent scores from the same approximately normal distribution for both groups. Both tests use the two groups’ sample variances to estimate the standard error of the difference in means. The only difference is how many standard errors we go in each direction to form the interval.

We estimate two means, one for each curriculum. That leaves us with {{degreesOfFreedom}} degrees of freedom for the two-sample t test.

With few students, the t cutoff gives us wider intervals. More of them include zero, so we get fewer false positives. Try increasing the number of students per experiment. What happens to the gap between the two false positive rates?"#;
