use laravel::db::{self, Transaction, col, values};

const PREVIOUS: &str = "Because we divide by the standard error, using our estimate multiplies the test statistic by the ratio of the true standard error to our estimate.";

const EXPLANATION: &str = r"Suppose our sample mean is $0.3$ above the hypothesized mean. With a true standard error of $0.2$, our test statistic is $0.3/0.2=1.5$. If we estimate the standard error to be $0.1$, we get $0.3/0.1=3$.

By what factor did our test statistic change? We divide the second result by the first.

$$\frac{3}{1.5}=\frac{0.3}{0.1}\div\frac{0.3}{0.2}=\frac{0.2}{0.1}=2$$

To divide by a fraction, we flip it and multiply. Since we’re using the same sample both times, the difference $\bar{x}-\mu_0$ cancels out.

$$\begin{aligned}
&\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}\div\frac{\bar{x}-\mu_0}{\mathrm{SE}}\\[6pt]
&=\frac{\cancel{\bar{x}-\mu_0}}{\widehat{\mathrm{SE}}}\times\frac{\mathrm{SE}}{\cancel{\bar{x}-\mu_0}}\\[6pt]
&=\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}
\end{aligned}$$

That leaves us with the true standard error divided by our estimate. When we substitute the formulas for both standard errors, the $\sqrt{n}$ terms cancel too.";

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
    let updated = body.replace(PREVIOUS, EXPLANATION);
    let updated_draft = draft.as_ref().map(|text| text.replace(PREVIOUS, EXPLANATION));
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
