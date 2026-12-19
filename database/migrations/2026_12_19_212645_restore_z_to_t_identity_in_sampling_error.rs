use laravel::db::{self, Transaction, col, values};

const RATIO: &str =
    r"$$\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}=\frac{\sigma/\sqrt{n}}{s/\sqrt{n}}=\frac{\sigma}{s}$$";

const IDENTITY: &str = r"We call the test statistic we calculate using the true standard error $z$. Multiplying $z$ by $\sigma/s$ gives us $t$.

$$\begin{aligned}
t&=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}\\[6pt]
&=\frac{\bar{x}-\mu_0}{\sigma/\sqrt{n}}\times\frac{\sigma}{s}\\[6pt]
&=z\times\frac{\sigma}{s}
\end{aligned}$$";

fn insert_identity(body: &str) -> String {
    if body.contains(r"z\times\frac{\sigma}{s}") {
        return body.to_owned();
    }
    body.replacen(RATIO, &format!("{RATIO}\n\n{IDENTITY}"), 1)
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
    let updated = insert_identity(&body);
    let updated_draft = draft.as_deref().map(insert_identity);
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
