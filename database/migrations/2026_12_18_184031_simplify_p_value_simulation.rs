use laravel::db::{self, Json, Transaction, col, values};

fn simplify(body: &str) -> String {
    let Some((before, rest)) = body.split_once("{{sample}}") else {
        return body.to_owned();
    };
    let Some((simulation, after)) = rest.split_once("### One-sided and two-sided hypothesis tests") else {
        return body.to_owned();
    };
    if !simulation.contains("{{samplingDistribution}}") {
        return body.to_owned();
    }
    let example = r#"{{sample}}

### How unusual is our sample mean?

Our sample mean is **{{sampleMean}}**. Suppose the null hypothesis is true. If we drew 10,000 samples of size {{sampleSize}}, how often would we get a sample mean at least as far from {{populationMean}} as ours?

{{distribution}}

Of our 10,000 simulated samples, **{{extremeCount}}** had a mean at least that far away. We’ve marked those sample means in red.

That proportion, **{{percentage}}**, is our estimate of the **two-sided p-value**.

{{count}}

To see how the histogram takes shape, explore the [sampling distribution](/concepts/sampling-distribution/sample-means#many-samples).

### One-sided and two-sided hypothesis tests"#;
    format!("{before}{example}{after}")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = simplify(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(simplify),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
