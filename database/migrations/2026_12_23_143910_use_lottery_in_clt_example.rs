use laravel::db::{self, Transaction, col, values};

// Only replace the original scaffold. The locally edited lesson already has this example.
const ORIGINAL: &str = r#"### A binomial example

Can a sample of 1,000 still be too small?

Suppose an event occurs independently with probability 0.001 on each trial. We record a 1 when it occurs and a 0 otherwise. The sample mean is the proportion of trials in which the event occurs.

In 1,000 trials we expect one occurrence, but the probability of observing none is $0.999^{1000}$, or about 37%. Dividing each count by the sample size changes the scale but leaves the shape unchanged.

We standardize the number of events by subtracting $np$ and dividing by $\sqrt{np(1-p)}$. This gives the same z-score as standardizing the sample proportion. The bars show the simulated results. The blue curve smooths over the gaps between possible values."#;
const LOTTERY: &str = r#"### A binomial process

Let's last consider an extreme example. Suppose there is a lottery that everyone is entered into every day for their entire life. The probability of winning is low, 0.01%, but winners receive a million dollars. Below we simulate this experiment for a population of 1 million people and plot people's average earnings."#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, current, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT comparison step"))?;
    let body = current.replace(ORIGINAL, LOTTERY);
    let draft_body = draft.as_ref().map(|text| text.replace(ORIGINAL, LOTTERY));
    if body == current && draft_body == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
