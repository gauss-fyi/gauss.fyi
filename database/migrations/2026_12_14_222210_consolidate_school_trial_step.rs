use std::collections::BTreeMap;

use laravel::db::{self, Json, Transaction, col, values};
use serde_json::Value;

#[derive(db::FromRow)]
struct Block {
    block_key: String,
    body: String,
    draft_body: Option<String>,
    has_draft: bool,
}

#[derive(db::FromRow)]
struct Revision {
    id: i64,
    snapshot: Json<Value>,
}

const STEP: &str = "clinical-trial";

// The old editor only stored paragraphs after their first edit. Freeze their
// defaults here so the step is a single Markdown document from now on.
const PARTS: &[(&str, &str)] = &[
    ("inline-trial-sampling-uncertainty", r#"Simulating Sampling Uncertainty: Student's T vs. Normal Distribution"#),
    ("inline-trial-curricula", r#"Imagine a randomized trial of a new way of teaching statistics. The school has only a small number of students, so it randomly assigns half of them to learn under the new curriculum and half to learn under the existing one. The school makes sure that neither students nor instructors share notes or otherwise allow “cross-contamination” between groups. (This is imaginary, after all.)"#),
    ("inline-trial-true-scores", r#"Now, imagine the new curriculum is equal in quality to the old one and we accurately measure student learning on a scale of 0 to 100. The true mean score in both groups is 85."#),
    ("inline-trial-significance", r#"Below, we can simulate up to a million repetitions of this trial. With $\alpha=0.05$, we expect false positives about 5% of the time. That is, we’ll incorrectly reject the null hypothesis that the two curricula produce the same mean score about 5% of the time."#),
    ("inline-trial-false-positive", r#"We assign {{value1}} students to each curriculum. We subtract the mean score under the existing curriculum from the mean score under the new one. If our 95% confidence interval for that difference excludes zero, we’ve made a **Type I error**. How close does each method get to 5%?"#),
    ("inline-trial-interval-key", r#"Each row shows the same trial twice. The dot is the mean difference and the line is its 95% confidence interval. Red marks a false positive. Arrows mark intervals that extend off the graph. Select a row to compare the two intervals. We round only for display."#),
    ("inline-trial-cutoffs", r#"Why do the tests disagree?"#),
    ("inline-trial-assumptions", r#"We draw independent scores from the same approximately normal distribution for both groups. Both tests use the two groups’ sample variances to estimate the standard error of the difference in means. The only difference is how many standard errors we go in each direction to form the interval."#),
    ("inline-trial-score-sd", r#"Try changing the score SD from 4 points to 2 and repeating the same trials. The differences in means and the widths of the intervals are both cut in half. The same intervals still include zero."#),
    ("inline-trial-degrees-of-freedom", r#"We estimate two means, one for each curriculum. That leaves us with {{value1}} degrees of freedom for the two-sample t test."#),
    ("inline-trial-tradeoff", r#"With few students, the t cutoff gives us wider intervals. More of them include zero, so we get fewer false positives. Try increasing the number of students per trial. What happens to the gap between the two false positive rates?"#),
];

fn is_part(key: &str) -> bool {
    PARTS.iter().any(|(name, _)| *name == key)
}

fn document(blocks: &BTreeMap<&str, &str>, historical: bool) -> String {
    let mut sections = vec![blocks[STEP].to_owned()];
    for &(key, default) in PARTS {
        if key == "inline-trial-interval-key" {
            sections.push("{{trialControls}}".into());
        }
        let text = blocks.get(key).copied().unwrap_or(if historical { "" } else { default });
        if !text.is_empty() {
            sections.push(match key {
                "inline-trial-sampling-uncertainty" | "inline-trial-cutoffs" => format!("### {text}"),
                "inline-trial-false-positive" => text.replace("{{value1}}", "{{studentsPerGroup}}"),
                "inline-trial-degrees-of-freedom" => text.replace("{{value1}}", "{{degreesOfFreedom}}"),
                _ => text.to_owned(),
            });
        }
        if key == "inline-trial-interval-key" {
            sections.push("{{trialResults}}".into());
        }
    }
    sections.join("\n\n")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'why-t' AND p.slug = 'sampling-error'"
    )
    .scalar::<i64>()
    .await? else {
        return Ok(());
    };
    let rows: Vec<Block> = db::table("content_blocks")
        .select(["block_key", "body", "draft_body", "has_draft"])
        .filter(col("concept_page_id").eq(page_id))
        .get()
        .await?;
    let mut published = BTreeMap::new();
    let mut draft = BTreeMap::new();
    let mut has_draft = false;
    for row in &rows {
        let key = row.block_key.as_str();
        if key == STEP || is_part(key) {
            published.insert(key, row.body.as_str());
            draft.insert(key, row.draft_body.as_deref().unwrap_or(&row.body));
            has_draft |= row.has_draft;
        }
    }
    let body = document(&published, false);
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(STEP))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: has_draft.then(|| document(&draft, false)),
            has_draft: has_draft,
            updated_at: laravel::now(),
        })
        .await?;
    for key in published.keys().copied().filter(|key| is_part(key)) {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key))
            .delete()
            .await?;
    }

    // Snapshots already include the defaults in effect at the time of each edit.
    let revisions: Vec<Revision> = db::table("content_revisions")
        .select(["id", "snapshot"])
        .filter(col("concept_page_id").eq(page_id))
        .get()
        .await?;
    for revision in revisions {
        let mut snapshot = revision.snapshot.0;
        let blocks = snapshot["blocks"].as_array_mut().expect("revision blocks");
        let saved: BTreeMap<_, _> = blocks.iter()
            .filter_map(|b| Some((b["block_key"].as_str()?, b["body"].as_str()?)))
            .collect();
        if !saved.contains_key(STEP) {
            continue;
        }
        let body = document(&saved, true);
        blocks.retain(|b| !b["block_key"].as_str().is_some_and(is_part));
        let step = blocks.iter_mut().find(|b| b["block_key"] == STEP).unwrap();
        step["body"] = Value::String(body);
        db::table("content_revisions")
            .filter(col("id").eq(revision.id))
            .update(values! { snapshot: Json(snapshot) })
            .await?;
    }
    Ok(())
}
