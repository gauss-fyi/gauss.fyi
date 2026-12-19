use laravel::db::{self, Json, Transaction, col, values};

const EXPLANATION: &str = r#"We don’t know how far off $s$ is in any one sample. But we can work out **how much an error in $s$ changes our test statistic** and **how often we make an error that large**.

### The same error has the same effect at any sample size

Suppose $z=1.5$. If we underestimate $\sigma$ by 25%, then $s=0.75\sigma$. Our test statistic becomes

$$t=1.5\times\frac{\sigma}{0.75\sigma}=1.5\times\frac{4}{3}=2.$$

That’s enough to cross the normal cutoff of $1.96$. Select an overestimate or underestimate to see how often we’d make an error that large in the same direction.

{{ratios}}

### Large errors are more common in small samples

It’s easier to see this using the [standard normal distribution](/concepts/normal-distribution), where $\mu=0$ and $\sigma=1$. Standardizing changes the units but leaves $\sigma/s$ unchanged.

With 5 cats, we have $5-1=4$ [degrees of freedom](/concepts/degrees-of-freedom/free-values). Choose a different number of degrees of freedom to see how the probability changes.

{{misses}}

:::details Where these probabilities come from

To calculate the sample variance $s^2$, we add up the squared deviations from the sample mean and divide by the degrees of freedom, $\nu=n-1$. Multiplying by $\nu$ gives us the sum again.

$$\nu s^2=\sum_{i=1}^n(x_i-\bar x)^2$$

For independent observations from a normal population, dividing this sum by the population variance $\sigma^2$ gives us a quantity that follows a **chi-square distribution** with $\nu$ degrees of freedom.

$$Q=\frac{\nu s^2}{\sigma^2}=\nu\left(\frac{s}{\sigma}\right)^2$$

We can use the area under this curve to find the probability of the error we selected.

{{chiSquare}}

Under the null hypothesis, $Z$ has a standard normal distribution and is independent of $Q$. Substituting $\sqrt{Q/\nu}$ for $s/\sigma$ gives us

$$T=Z\times\frac{\sigma}{s}=\frac{Z}{\sqrt{Q/\nu}}.$$

For each possible value of $Q$, we get a normal curve with a different width. When we combine those curves according to how often each width occurs, we get the t-distribution.

:::

### The critical values account for all the possible errors

Now let both the sample mean and $s$ vary. For independent observations from a normal population, these two quantities vary independently. When the null hypothesis is true, the resulting values of $t$ follow the [t-distribution](/concepts/t-distribution).

To find the overall rejection rate, we **average the rejection probabilities** for all possible values of $\sigma/s$, giving more weight to ratios that occur more often.

Here’s how that adds up over 10,000 samples. We use the same test statistic for each sample and change only the cutoffs.

{{counts}}

For samples of {{sampleSize}} cats, the normal cutoffs of $\pm1.96$ give us a rejection rate of **{{normalRate}}**. The t cutoffs of **±{{critical}}** give us 5% across all samples. The two groups can still have very different rejection rates.

We can find those t cutoffs by moving the boundaries away from zero until the two tails together contain 5% of the area under the curve.

{{tails}}

"#;

fn connect_errors(body: &str) -> String {
    let Some((algebra, rest)) = body.split_once("But if we don’t know $\\sigma$, how can we possibly know") else {
        return body.to_owned();
    };
    let Some((_, simulation)) = rest.split_once("### The same samples with different cutoffs") else {
        return body.to_owned();
    };
    format!("{algebra}{EXPLANATION}### The same samples with different cutoffs{simulation}")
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
    let updated = connect_errors(&body);
    let updated_draft = draft.as_deref().map(connect_errors);
    let slots = crate::cms::extract_slots(&updated);
    if updated == body || updated_draft.as_deref().is_some_and(|text| crate::cms::extract_slots(text) != slots) {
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
