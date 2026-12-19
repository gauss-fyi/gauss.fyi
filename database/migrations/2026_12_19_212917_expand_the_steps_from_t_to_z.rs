use laravel::db::{self, Transaction, col, values};

const PREVIOUS: &str = r"We call the test statistic we calculate using the true standard error $z$. Multiplying $z$ by $\sigma/s$ gives us $t$.

$$\begin{aligned}
t&=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}\\[6pt]
&=\frac{\bar{x}-\mu_0}{\sigma/\sqrt{n}}\times\frac{\sigma}{s}\\[6pt]
&=z\times\frac{\sigma}{s}
\end{aligned}$$";

const STEPS: &str = r"We call the test statistic we calculate using the true standard error $z$. To see how $t$ relates to $z$, we first rewrite division by $s/\sqrt{n}$ as multiplication by $\sqrt{n}/s$.

$$\begin{aligned}
t&=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}\\[8pt]
&=(\bar{x}-\mu_0)\times\frac{\sqrt{n}}{s}\\[8pt]
&=\frac{(\bar{x}-\mu_0)\sqrt{n}}{s}
\end{aligned}$$

We want $\sigma$ in the denominator so we can use the true standard error. We can multiply by $\sigma/\sigma$ without changing the value of $t$ because $\sigma/\sigma=1$. Then we swap the denominators.

$$\begin{aligned}
t&=\frac{(\bar{x}-\mu_0)\sqrt{n}}{s}\times\frac{\sigma}{\sigma}\\[8pt]
&=\frac{(\bar{x}-\mu_0)\sqrt{n}}{\sigma}\times\frac{\sigma}{s}
\end{aligned}$$

The first fraction now gives us the difference between the two means divided by the true standard error. That’s $z$.

$$\begin{aligned}
t&=\underbrace{\frac{\bar{x}-\mu_0}{\sigma/\sqrt{n}}}_{z}\times\frac{\sigma}{s}\\[8pt]
&=z\times\frac{\sigma}{s}
\end{aligned}$$";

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
    let updated = body.replacen(PREVIOUS, STEPS, 1);
    let updated_draft = draft.as_ref().map(|text| text.replacen(PREVIOUS, STEPS, 1));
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
