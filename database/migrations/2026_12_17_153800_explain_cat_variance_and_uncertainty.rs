use laravel::db::{self, Json, Transaction, col, values};

const SECTION: &str = r"### What’s missing here?

In our simulation, we know the population mean and standard deviation. In practice, we usually have to estimate both from one sample.

Estimating the mean uses up [one degree of freedom](/concepts/degrees-of-freedom/free-values#variance-bias). If we divided the sum of squared deviations from the sample mean by $n$, we’d underestimate the population variance on average. That’s why we already divided by $n-1$ in Step 2.

$$s^2=\frac{\sum_{i=1}^{n}(x_i-\bar{x})^2}{n-1}$$

That correction makes the sample variance unbiased. But the sample standard deviation $s$ still varies from sample to sample. So does our estimate of the standard error in Step 3.

$$\widehat{\mathrm{SE}}(\bar{x})=\frac{s}{\sqrt{n}}$$

The normal approximation above treats this estimate as if we knew the true standard error. With small samples, that can give us confidence intervals that are too narrow and p-values that are too small. For independent observations from a normal population, Student’s $t$-distribution with $n-1$ degrees of freedom accounts for that extra uncertainty.";

fn explain_uncertainty(body: &str) -> String {
    if body.contains("### What’s missing here?") {
        return body.to_owned();
    }
    format!("{}\n\n{SECTION}", body.trim_end())
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-quantifying-uncertainty' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = explain_uncertainty(&body);
    let updated_draft = draft.as_deref().map(explain_uncertainty);
    if updated != body || updated_draft != draft {
        db::table("content_blocks")
            .filter(col("id").eq(id))
            .update(values! {
                slots: Json(crate::cms::extract_slots(&updated)),
                body: updated, draft_body: updated_draft, updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}
