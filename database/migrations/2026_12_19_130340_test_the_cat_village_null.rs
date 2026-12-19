use laravel::db::{self, Json, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let slots = Json(crate::cms::extract_slots(BODY));
    db::query!(
        "UPDATE content_blocks b SET label = 'Sampling', title = 'Sampling and the null hypothesis',
         body = {BODY}, slots = {slots}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
         AND b.block_key = 'step-1' AND NOT b.has_draft AND NOT p.has_draft
         AND b.body LIKE '%Suppose we want to find out whether cats’ whiskers are getting longer.%'"
    )
    .update()
    .await?;
    Ok(())
}

const BODY: &str = r#"{{cat}}In our walkthrough on [p-values](/concepts/p-values), we asked whether the cats in our village travel an average of {{mean}} per day. Let’s test the same hypotheses again.

**Null hypothesis** $H_0: \mu =$ {{mean}} per day

**Alternative hypothesis** $H_a: \mu \ne$ {{mean}} per day

This time, we’ll **make the null hypothesis true**. We’ll use a normal distribution for daily travel distances, with a mean of {{mean}} and a standard deviation of {{sd}}.

We’ll set our significance level to $\alpha=0.05$. Since we know the null hypothesis is true, any time we reject it, we’ve made a mistake. Over many samples, we should make that mistake about **5% of the time**.

### Rejection rates when the null hypothesis is true

We draw 10,000 random samples of {{sampleSize}} cats each and calculate two test statistics for each sample. For $z$, we use the population standard deviation $\sigma$. For $t$, we estimate $\sigma$ with the sample standard deviation $s$.

We apply the same rule to both statistics. We reject $H_0$ if the statistic is below $-1.96$ or above $1.96$. These cutoffs leave about 5% of the [standard normal distribution](/concepts/normal-distribution) in the two tails.

{{scores}}

Try reducing the sample size to 5 cats and compare the two rejection rates. Why does estimating $\sigma$ increase the rejection rate?"#;
