use laravel::db::{self, Transaction, col, values};

const PREVIOUS: &str = r"### Each range of $\sigma/s$ contributes to the rejection rate

What if we multiply the normal cutoff by the average of $\sigma/s$? We can compare the rejection rate we get with this adjustment to the rates we get using the normal and t cutoffs.

We simulate 10 million values each of $|z|$ and $\sigma/s$. Under the null hypothesis in our example, these are independent. We group both into bins of width $0.001$. For each combination of bins, we multiply their midpoints to approximate $|t|$ and their weights to find how often that combination occurs.

Each row’s weight is the proportion of samples in that range of $\sigma/s$. Multiplying the weight by the rejection rate within the row gives us its contribution to the overall rejection rate in percentage points (pp).

Select a range to see smaller bins.

{{cutoffs}}

To find the grid cutoff, we start with the largest values of $|t|$ and add their weights until we reach the chosen significance level. For a one-sided test we count only half of each weight, since either sign is equally likely.";

const TABLE: &str = r"### The average multiplier

We simulate 10 million values of $\sigma/s$ and group them into ranges. Each row’s weight is the proportion of samples in that range. We multiply the average $\sigma/s$ in each row by its weight, then add the results to get the **weighted average**.

How close do we get to the t critical value if we multiply the normal critical value by this average?

Select a range to see smaller bins.

{{cutoffs}}

The product gives us a rough approximation. The exact t critical value depends on the full distribution of $\sigma/s$.";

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
    let updated = body.replace(PREVIOUS, TABLE);
    let updated_draft = draft.as_deref().map(|text| text.replace(PREVIOUS, TABLE));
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
