use laravel::db::{self, Json, Transaction, col, values};

const HEADING: &str = "### Larger sample sizes have smaller standard deviations";
const FIGURE: &str = "{{standardDeviations}}";

fn add_comparison(body: &str) -> String {
    if body.contains(FIGURE) {
        return body.to_owned();
    }
    if let Some(heading) = body.lines().find(|line| {
        line.starts_with("### ") && line.trim_end_matches('.').ends_with("have smaller standard deviations")
    }) {
        return body.replacen(heading, &format!("{heading}\n\n{FIGURE}"), 1);
    }

    // The original lesson has the sample-size figure but no separate SD heading.
    let section = format!("{HEADING}\n\n{FIGURE}");
    if let Some(next) = body.lines().find(|line| line.starts_with("### Any population shape")) {
        return body.replacen(next, &format!("{section}\n\n{next}"), 1);
    }
    format!("{}\n\n{section}", body.trim_end())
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
    let updated = add_comparison(&body);
    let updated_draft = draft.as_deref().map(add_comparison);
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
