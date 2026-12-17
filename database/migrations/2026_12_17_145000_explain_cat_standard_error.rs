use laravel::db::{self, Json, Transaction, col, values};

const CALCULATION: &str = r"{{samples}}

### Calculating the standard error

The standard deviation of the distances traveled by all the cats in our village is **{{populationSD}}**. With {{catsPerSample}} per sample, we can use the formula above to calculate the length of the gold bracket.

{{seCalculation}}

How close did we get in the simulation? We calculated a mean for each of the {{drawCount}} samples. The standard deviation of those means is **{{simulatedSD}}**.

Click **Redraw** a few times. Each new set of samples gives us a slightly different estimate of the standard error. The formula gives us the same answer each time because the population and sample size stay the same.

{{population}}";

fn explain_calculation(body: &str) -> String {
    if body.contains("{{seCalculation}}") {
        return body.to_owned();
    }
    body.replace("cats in each sample.:", "cats in each sample.")
        .replacen("{{samples}}", CALCULATION, 1)
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-standard-error' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = explain_calculation(&body);
    let updated_draft = draft.as_deref().map(explain_calculation);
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
