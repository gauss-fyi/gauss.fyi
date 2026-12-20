use laravel::db::{self, Transaction, col, values};

const TABLE: &str = r"### The average multiplier

We simulate 10 million values of $\sigma/s$ and group them into ranges. Each row’s weight is the proportion of samples in that range. We multiply the average $\sigma/s$ in each row by its weight, then add the results to get the **weighted average**.

How close do we get to the t critical value if we multiply the normal critical value by this average?

Select a range to see smaller bins.

{{cutoffs}}

The product gives us a rough approximation. The exact t critical value depends on the full distribution of $\sigma/s$.";

const HISTOGRAM: &str = r"### Finding the critical values by simulation

Under the null hypothesis, we simulate one million samples from a normal population. For each sample, we multiply $z$ by that sample’s $\sigma/s$ to get $t$.

For a two-sided test, we care about how far $t$ is from zero in either direction. So we take the absolute value of each product.

$$|t|=\left|z\times\frac{\sigma}{s}\right|$$

If we want to reject a true null hypothesis 5% of the time, where should we draw the line?

{{cutoffs}}

For a two-sided test at the 5% level, we draw the line at the **95th percentile** of $|t|$. The 5% of samples beyond that line include both large negative and large positive values of $t$.";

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
    let updated = body.replace(TABLE, HISTOGRAM);
    let updated_draft = draft.as_deref().map(|text| text.replace(TABLE, HISTOGRAM));
    if updated == body && updated_draft == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: updated, draft_body: updated_draft, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
