use laravel::db::{self, Transaction, col, values};

const EXAMPLE: &str = r"Suppose our sample mean is $2.3$ and the hypothesized mean is $2$. If we know the true standard error is $0.2$, our test statistic is

$$z=\frac{2.3-2}{0.2}=\frac{0.3}{0.2}=1.5$$

If we instead estimate the standard error to be $0.1$, our test statistic is

$$t=\frac{2.3-2}{0.1}=\frac{0.3}{0.1}=3$$";

const COMPARISON: &str = r"Our sample mean is still $0.3$ above the hypothesized mean. That difference amounts to $1.5$ true standard errors or $3$ estimated standard errors. If we used the standard normal curve for both, we’d reject the null hypothesis at the 5% level for $3$ but not for $1.5$.

**By what factor did underestimating the standard error increase our test statistic?** We divide $t$ by $z$. To divide by a fraction, we flip it and multiply.

$$\begin{aligned}
\frac{t}{z}&=\frac{3}{1.5}\\[8pt]
&=\frac{0.3}{0.1}\div\frac{0.3}{0.2}\\[8pt]
&=\frac{\cancel{0.3}}{0.1}\times\frac{0.2}{\cancel{0.3}}\\[8pt]
&=\frac{0.2}{0.1}=2
\end{aligned}$$

That $2$ is the multiplier. **Halving the standard error doubled our test statistic** from $1.5$ to $3$.

We used the same sample both times, so the $0.3$ canceled out. The same thing happens for any nonzero difference $\bar{x}-\mu_0$. Let’s write that calculation again, this time using $\mathrm{SE}$ for $0.2$ and $\widehat{\mathrm{SE}}$ for $0.1$.";

fn connect_scores(body: &str) -> String {
    let Some((before, rest)) = body.split_once("By what factor did our test statistic change?") else {
        return body.to_owned();
    };
    let Some((_, algebra)) = rest.split_once(
        r"$$\begin{aligned}
&\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}",
    ) else {
        return body.to_owned();
    };
    let before = before
        .replace(r"$$\sigma = 0.2 $$", r"$$\mathrm{SE} = 0.2 $$")
        .replace(r"$$t = \frac{2.3 - 2}{0.2}", r"$$z = \frac{2.3 - 2}{0.2}")
        .replace("Suppose our sample mean is $0.3$ above the hypothesized mean. With a true standard error of $0.2$, our test statistic is $0.3/0.2=1.5$. If we estimate the standard error to be $0.1$, we get $0.3/0.1=3$.", EXAMPLE);
    let algebra = algebra.replace(
        "We call the test statistic we calculate using the true standard error $z$. To see how $t$ relates to $z$,",
        "To see how $t$ relates to $z$,",
    );
    let start = r"$$\begin{aligned}
\frac{t}{z}&=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}";
    format!("{before}{COMPARISON}\n\n{start}{algebra}")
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
    let updated = connect_scores(&body);
    let updated_draft = draft.as_deref().map(connect_scores);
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
