use laravel::db::{self, Json, Transaction, col, values};

const OLD: &str =
    "### Smaller samples sizes generate a wider sampling distribution and more prone to quirks\n\n{{smallSamples}}";
const PLACEHOLDER: &str = "-- examples here --";
const SECTION: &str = r#"### Quirks of measurement scales can break the normal approximation, especially with small samples

There are situations where sampling distributions may not be fully normal. If you click "include indoor cats" above, the population will include near-0 values. This can break the normal approximation, especially for small sample sizes. We reproduce a couple examples below.

{{smallSamples}}

You can see that with very small samples, the normal curve does not map on to the sampling distribution well. If you look closely, you may even notice that for samples of size 20, the mean and mode are still not the same (in a normal distribution, the mean, median, and mode are equal).

This in practice is typically not a problem. It's rare to sample only 5 or 10 cases, although it happens sometimes, for example when studying rare diseases. The best way to figure out if this would be an issue is to simulate data, as we have done here."#;

fn move_examples(body: &str) -> String {
    let Some((before, after)) = body.split_once(OLD) else {
        return body.to_owned();
    };
    let without = format!("{}\n\n{}", before.trim_end(), after.trim_start());
    if without.contains(PLACEHOLDER) {
        return without
            .replacen(PLACEHOLDER, "{{smallSamples}}", 1)
            .replace("may not be fully normals.", "may not be fully normal.")
            .replace(
                "simulate date, as we have done here.",
                "simulate data, as we have done here.",
            );
    }
    format!("{}\n\n{SECTION}", without.trim_end())
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key = 'step-normal-approximation' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let updated = move_examples(&body);
    let updated_draft = draft.as_deref().map(move_examples);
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
