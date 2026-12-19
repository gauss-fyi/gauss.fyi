use laravel::db::{self, Json, Transaction, col, values};

const DERIVATION: &str = r#"$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{5}}$$

Both statistics have **the same numerator**, $\bar{x}-\mu_0$. For our sample of 5 cats, that’s the difference between the sample mean and the mean we specified in the null hypothesis.

We can isolate that difference by multiplying both sides of each equation by its denominator. For $z$, we multiply by the true standard error. For $t$, we multiply by the estimated standard error.

$$\begin{aligned}
z\times\frac{\sigma}{\sqrt{5}}&=\bar{x}-\mu_0\\[6pt]
t\times\frac{s}{\sqrt{5}}&=\bar{x}-\mu_0
\end{aligned}$$

Since the right sides are identical, we can set the left sides equal to each other.

$$t\times\frac{s}{\sqrt{5}}=z\times\frac{\sigma}{\sqrt{5}}$$

Multiplying both sides by $\sqrt{5}$ cancels the two denominators.

$$t\times s=z\times\sigma$$

Finally, we divide both sides by $s$ to solve for $t$.

$$t=z\times\frac{\sigma}{s}$$"#;

fn five_cat_example(body: &str) -> String {
    let mut text = body
        .replace(r"\sigma/\sqrt{n}", r"\sigma/\sqrt{5}")
        .replace(r"$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}=z\times\frac{\sigma}{s}$$", DERIVATION)
        .replace("For 5 cats, we have 4 degrees of freedom.", "For 5 cats, we have $5-1=4$ degrees of freedom.")
        .replace("Select 5 cats below and switch between", "Switch between");
    if !text.contains("{{rates}}") {
        text.insert_str(0, "{{rates}}\n\n");
    }
    text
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
    let updated = five_cat_example(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&updated)),
            body: updated, draft_body: draft.as_deref().map(five_cat_example), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
