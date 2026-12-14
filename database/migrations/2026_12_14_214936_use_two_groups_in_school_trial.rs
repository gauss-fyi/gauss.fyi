use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let title = "Student’s t-distribution can make statistical inference more accurate";
    let body = INTRO;
    let original = CLINICAL;
    let revision = SCHOOL;
    db::query!(
        "UPDATE content_blocks SET
           label = CASE WHEN label = 'A small clinical trial' THEN 'A small randomized trial' ELSE label END,
           title = CASE WHEN title IN ('How often do we get the wrong answer?', 'Student’s t-distribution makes statistical inference more accurate') THEN {title} ELSE title END,
           body = CASE WHEN body IN ({original}, {revision}) THEN {body} ELSE body END,
           updated_at = {now}
         WHERE block_key = 'clinical-trial' AND concept_page_id IN (
             SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'
         )"
    )
    .update()
    .await?;
    Ok(())
}

const INTRO: &str = r#"We use Student’s t-distribution when making inferences about means because it accounts for the uncertainty that comes from estimating the standard error. We’ll explain the mathematical reasons why later.

First, let’s demonstrate the problem with using the normal distribution when we estimate the standard error from a small sample.

Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. The school makes sure that neither students nor instructors share notes or otherwise allow “cross-contamination” between groups. (This is imaginary, after all.)

Now, imagine the new curriculum is equal in quality to the old one and we accurately measure student learning on a scale of 0 to 100. The true mean score in both groups is 85.

Below, we can simulate up to a million repetitions of this trial. With $\alpha=0.05$, we expect false positives about 5% of the time. That is, about 5% of the time, we’ll incorrectly reject the null hypothesis that the two curricula produce the same mean score."#;

const CLINICAL: &str = r#"Suppose we’re testing a blood pressure medication. Each patient takes the medication in one period and a placebo in another, in random order. We subtract their blood pressure on the medication from their blood pressure on the placebo. A positive difference means their blood pressure was lower on the medication.

In our simulation, the drug has **no effect**. If we repeat the trial thousands of times, how often will we conclude that it changes blood pressure?"#;

const SCHOOL: &str = r#"We use the Student's t-distribution when making statistical inferences because it accurately accounts for uncertainty in the sampling distribution. We will explain the mathematical reasons why later.

First, let's demonstrate the problem with using the normal distribution for statistical inference from samples.

Imagine a randomized trial of a new  way of teaching statistics. The school only has a small number of students, so they randomly assign half of students to learn under the new curriculum and half to learn using the existing one. They ensure neither students nor instructors share notes or otherwise allow "cross-contamination" between groups. (This is imaginary, after all.)

Now, imagine the new curriculum was equal in quality to the old one and we accurately measure student learning on a scale of 0-100. The true mean in both group is 85.

Below, we will simulate millions of repetitions of this trial. With $\alpha=0.05$, we expect to have false positives -- to incorrectly reject the null hypothesis that there is no difference in quality between the two instructional strategies -- about 5% of the time."#;
