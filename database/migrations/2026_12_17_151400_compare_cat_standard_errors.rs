use laravel::db::{self, Json, Transaction, col, values};

const SIMULATION: &str = "The standard deviation of the {{drawCount}} simulated sample means is **{{simulatedSD}}**. The two values differ by only **{{difference}}**.";
const REDRAW: &str = "Click **Redraw** to draw new samples. Notice how closely the simulated standard deviation tracks the calculated standard error.";

fn clarify(body: &str) -> String {
    let text = body
        .replace("it quantifies the uncertainty of any sample-based estimate.", "it quantifies the uncertainty in an estimate due to sampling.")
        .replace("The standard deviation of our simulated sampling distribution {{drawCount}} samples is **{{simulatedSD}}**. They differ by only [[put difference here]].", SIMULATION)
        .replace("How close did we get in the simulation? We calculated a mean for each of the {{drawCount}} samples. The standard deviation of those means is **{{simulatedSD}}**.", SIMULATION)
        .replace("Click **Redraw** to draw new samples. Most draws will differ by only a thousandth or so.", REDRAW)
        .replace("Click **Redraw** a few times. Each new set of samples gives us a slightly different estimate of the standard error. The formula gives us the same answer each time because the population and sample size stay the same.", REDRAW)
        .replace("When we add up the distances for all $n$ cats to calculate a sample mean, we have to add up their variances too.", "Because we sample the cats independently, the variance of the sum of their distances is the sum of their variances.");
    if text.contains("{{difference}}") {
        return text;
    }
    if text.contains("[[put difference here]]") {
        return text.replace("[[put difference here]]", "**{{difference}}**");
    }
    text.replacen(
        "{{simulatedSD}}**.",
        "{{simulatedSD}}**. The two values differ by **{{difference}}**.",
        1,
    )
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
    let updated = clarify(&body);
    let updated_draft = draft.as_deref().map(clarify);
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
