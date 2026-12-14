use laravel::db::{self, Transaction, col, values};

#[derive(db::FromRow)]
struct Step {
    id: i64,
    block_key: String,
    title: String,
    body: String,
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let steps = db::query!(
        "SELECT b.id, b.block_key, b.title, b.body
         FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE NOT b.has_draft AND (
             (c.slug = 'standard-deviation' AND p.slug = 'spread' AND b.block_key = 'step-3')
             OR (c.slug = 'degrees-of-freedom' AND p.slug = 'free-values' AND b.block_key = 'variance-bias')
         ) FOR UPDATE OF b"
    )
    .select_as::<Step>()
    .await?;

    for step in steps {
        let title = step.title.replace("Calculate deviations (or residuals)", "Calculate deviations");
        let body = if step.block_key == "step-3" {
            step.body
                .replace(
                    "a value’s distance from the mean of a collection of values: ",
                    "the difference between a value and the mean of a collection of values, ",
                )
                .replace(" Here, a deviation is the same as a residual.", "")
        } else {
            variance_proof(&step.body)
        };
        if title != step.title || body != step.body {
            db::table("content_blocks")
                .filter(col("id").eq(step.id))
                .update(values! { title: title, body: body, updated_at: laravel::now() })
                .await?;
        }
    }
    Ok(())
}

// Keep the existing widget names so saved lessons and the editor still resolve them.
fn variance_proof(body: &str) -> String {
    body.replace("the residuals, or deviations of each observation", "the deviation of each observation")
        .replace("a sample mean to calculate residuals", "the sample mean to calculate deviations")
        .replace("squared residuals", "squared deviations")
        .replace("The residual and the sampling error", "The deviation and the sampling error")
        .replace("This gives us the residual,", "This gives us the deviation from the sample mean,")
        .replace("$r_i$ for the residual", "$d_i$ for the deviation from the sample mean")
        .replace("its own residual", "its own deviation")
        .replace("Each residual is a deviation from the sample mean. Squaring the residuals", "Squaring the deviations")
        .replace("multiply every residual", "multiply every deviation")
        .replace("add the residuals", "add the deviations")
        .replace("The residuals add up", "The deviations add up")
}
