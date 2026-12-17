use laravel::db::{self, Json, Transaction, col, values};

const FIGURES: [(&str, &str); 4] = [
    ("### Larger sample sizes generate a narrower sampling distribution", "{{sampleSizes}}"),
    ("### Smaller samples sizes generate a wider sampling distribution and more prone to quirks", "{{smallSamples}}"),
    ("### Any population shape generates normal approximations", "{{populationShapes}}"),
    ("### Even with relative few sample draws from a population, the approximation is pretty accurate", "{{drawCounts}}"),
];

fn add_figures(body: &str) -> String {
    let mut result = body.to_owned();
    for (heading, slot) in FIGURES {
        if result.contains(slot) {
            continue;
        }
        let section = format!("{heading}\n\n{slot}");
        if result.lines().any(|line| line.trim() == heading) {
            result = result.replacen(heading, &section, 1);
        } else {
            result.push_str("\n\n");
            result.push_str(&section);
        }
    }
    result
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-normal-approximation'"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_figures(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body, draft_body: draft.as_deref().map(add_figures), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
