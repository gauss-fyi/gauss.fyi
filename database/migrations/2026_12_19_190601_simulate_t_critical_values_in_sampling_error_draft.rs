use laravel::db::{self, Json, Transaction, col, values};

const SIMULATION: &str = r#"For any given number of [degrees of freedom](/concepts/degrees-of-freedom/free-values), we can find the **critical values** of $t$ that leave the percentage we want in the two tails of the [t-distribution](/concepts/t-distribution).

With **{{df}} degrees of freedom**, the critical values **±{{critical}}** leave **{{target}}** in the two tails combined, or {{half}} in each tail.

We can approximate these values by sampling. Under the null hypothesis, we draw 10,000 samples of {{sampleSize}} cats each and calculate $t$ for each sample. We move the cutoffs until the {{outside}} $t$-statistics farthest from zero lie outside them.

{{simulation}}

Our simulated critical values are **±{{estimated}}**. The true critical values are **±{{critical}}**.

{{cutoffs}}

:::details Calculating the critical values without simulation

For each sample, we calculate

$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}.$$

We don’t know how far off $s$ is in a particular sample. But for independent observations from a normal population, we know how $s^2$ varies across samples. With $\nu=n-1$ degrees of freedom, the following quantity has a chi-square distribution.

$$Q=\nu\frac{s^2}{\sigma^2}\sim\chi^2_\nu$$

Dividing by $\nu$, taking the square root, and inverting the ratio gives us

$$\frac{\sigma}{s}=\sqrt{\frac{\nu}{Q}}.$$

Under the null hypothesis, the sample mean and sample variance vary independently. For any proposed cutoffs, we can calculate the probability of exceeding them for each possible value of $\sigma/s$.

We choose the cutoffs that give us the desired tail percentage after averaging those probabilities.

:::

### Larger samples give more precise estimates of the variance

With larger samples, $s$ tends to be closer to $\sigma$. We can move the critical values closer to zero and still leave the same percentage in the tails.

The t-distribution accounts for sampling error in our estimate of the population variance. The probability in the tails is a **weighted average** across all possible values of $\sigma/s$. Errors that occur more often count more. That’s how we get the rejection rate we chose when the null hypothesis is true."#;

fn add_simulation(body: &str) -> String {
    if body.contains("{{ratios}}") && body.contains("{{comparison}}") {
        SIMULATION.to_owned()
    } else {
        body.to_owned()
    }
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = add_simulation(&body);
    let updated_draft = draft.as_deref().map(add_simulation);
    let slots = crate::cms::extract_slots(&updated);
    if updated == body
        || updated_draft
            .as_deref()
            .is_some_and(|text| crate::cms::extract_slots(text) != slots)
    {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(slots), body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
