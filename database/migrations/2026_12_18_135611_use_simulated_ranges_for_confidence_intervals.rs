use laravel::db::{self, Json, Transaction, col, values};

const RANGES: &str = r#"To find the middle 95%, we sort the {{drawCount}} sample means from smallest to largest. We set aside the lowest {{tail95}} and the highest {{tail95}}. The smallest and largest of the remaining {{kept95}} sample means give us the lower and upper limits.

{{simulatedCoverage}}

- The middle 68% of our sample means fall between {{lower68}} and {{upper68}}.
- The middle 95% of our sample means fall between {{lower95}} and {{upper95}}.
- The middle 99% of our sample means fall between {{lower99}} and {{upper99}}."#;

fn simulated_ranges(body: &str) -> String {
    let mut result = Vec::new();
    for paragraph in body.split("\n\n") {
        if paragraph.starts_with("### Percentage of the area under the standard normal curve within")
            || paragraph.starts_with("### Percentage of simulated sample means within")
            || paragraph.starts_with("The below table provides the percentage of sampling means within")
            || matches!(paragraph, "{{normalCoverage}}" | "{{simulatedCoverage}}")
        {
            continue;
        }
        if paragraph.starts_with("- We expect 68% of sample means to fall within ±{{se}}") {
            result.push(RANGES.to_owned());
            continue;
        }
        let text = paragraph
            .replace("10,000 samples of size {{sampleSize}}", "{{drawCount}} samples of size {{sampleSize}}")
            .replace("The bars above the histogram show where we’d expect about 68%, 95%, and 99% of the sample means to fall in the distribution. This works because the sampling distribution is approximately normally distributed.", "The bars above the histogram show the middle 68%, 95%, and 99% of our simulated sample means.")
            .replace("The bars above the histogram show where we’d expect about 68%, 95%, and 99% of the sample means to fall if the sampling distribution were normal.", "The bars above the histogram show the middle 68%, 95%, and 99% of our simulated sample means.")
            .replace(" Because the sampling distribution is normally distributed, we can rely upon the properties of the normal distribution to make these statements:", "");
        result.push(text);
    }
    result.join("\n\n")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = simulated_ranges(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(simulated_ranges),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
