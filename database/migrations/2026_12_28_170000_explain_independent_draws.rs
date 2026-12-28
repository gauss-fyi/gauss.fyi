use laravel::db::{self, Json, Transaction};

const BODY: &str = r#"The **law of large numbers** states that if we make independent and identically distributed (i.i.d.) draws from a population with a finite mean, the average of those values will converge to the population mean as the number of draws increases.

### Independence

Independence means that the probability of drawing a value in any given range does not depend on the values of the other draws.

For example, when flipping a fair coin, the outcome of any toss does not affect future tosses.

In the context of sampling, knowing the values of past draws tells us nothing about the value of the next draw.

### Identically distributed

Identically distributed means that all draws come from the same probability distribution.

For example, if we flip the same fair coin each time, the probability of heads is 50% on every toss.

### Illustration

Choose a scenario and click **Play** below to simulate the law of large numbers. We expect to see the sample averages converge to the population mean.

{{illustration}}

### Handling violations of i.i.d. in practice

If we sample several people from the same household and their responses are correlated, this violates independence.

We can also make i.i.d. draws and still get the wrong answer. For example, suppose we conduct a survey by random digit dialing. Some people don’t have a phone. Others refuse to pick up when they don’t recognize the number.

Even if we make a million calls, our sample average may converge to the mean among people who answer the phone. That mean can differ from the population mean.

Sometimes certain segments of the population are purposely oversampled to ensure we have enough observations from a subgroup of theoretical interest. If we know each person’s probability of selection, we can weight their response by the inverse of that probability.

Likewise, in surveys and polls, we can adjust the weights to account for differences in how likely people are to respond. Weighting can reduce bias in our estimate, but it doesn’t make the original draws i.i.d."#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let body = BODY;
    let slots = Json(crate::cms::extract_slots(body));
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = {body}, slots = {slots}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'law-of-large-numbers'
           AND p.slug = 'overview' AND b.block_key = 'step-1'
           AND NOT b.has_draft AND NOT p.has_draft AND md5(b.body) = '317944e00116df794566e5cacee0249d'"
    )
    .update()
    .await?;
    Ok(())
}
