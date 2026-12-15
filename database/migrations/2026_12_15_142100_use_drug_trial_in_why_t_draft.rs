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

    db::table("content_blocks")
        .filter(
            col("concept_page_id").eq(page_id)
                & col("block_key").eq("step-4")
                & col("has_draft").eq(false)
                & col("title").eq("Should the school change its curriculum?")
                & col("body").like("Imagine a randomized experiment of a new way of teaching statistics.%"),
        )
        .update(values! {
            label: "A randomized trial",
            title: "Does the drug work?",
            body: BODY,
            slots: Json(crate::cms::extract_slots(BODY)),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const BODY: &str = r#"In this fictional trial, we’re testing a drug for a rare skin condition that makes the palms of your hands itch every evening. The condition is harmless, but the itching can keep you awake.

The drug is supposed to shorten these episodes. It also causes dry mouth. You might be willing to put up with dry mouth for a good night’s sleep. But if the drug doesn’t work, all you get is the side effect.

Because the condition is rare, it’s hard to recruit patients. We randomly assign {{patientsPerGroup}} patients to take the drug and the same number to take a placebo. We measure how long the itching lasts each evening.

In our simulation, **the drug has no effect on itching**. In both groups, the duration of itching follows a normal distribution with a mean of 85 minutes and a standard deviation of 5 minutes.

We calculate two 95% confidence intervals for the difference in mean duration (drug minus placebo). Both use the same estimated standard error. One uses the normal critical values and the other uses the t critical values. We estimate two group means, so we have $n-2$ degrees of freedom ({{degreesOfFreedom}}).

An interval entirely below zero suggests the drug helps. One entirely above zero suggests it makes the itching worse. Both conclusions are false positives. With a two-sided test at $\alpha=0.05$, we’re aiming for 5% in total, with 2.5% in each direction.

How often will we mistakenly conclude that the drug works?

{{trialControls}}

Each line represents one trial. The dot shows the difference in mean minutes of itching between the drug and placebo groups.

{{trialResults}}

What does it mean for a statistical test to be **well calibrated**? If we set $\alpha=0.05$ and the drug has no effect, we should get a false positive in about 5% of trials.

If our test makes an ineffective drug look helpful too often, more patients may decide to take it. They’ll still itch, and now they’ll have a dry mouth, too."#;
