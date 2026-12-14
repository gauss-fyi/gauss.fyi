use std::collections::BTreeMap;

use laravel::db::{self, Json, Transaction, col, values};
use serde::Deserialize;
use serde_json::{Value, json};

// Frozen keys and defaults from the paragraph editor. Only this migration needs
// to know which pieces of the original lessons belonged to each step.
#[derive(Deserialize)]
struct Step {
    key: String,
    label: String,
    title: String,
    parts: Vec<Part>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Part {
    Widget(String),
    Text {
        key: String,
        text: String,
        #[serde(default)]
        prefix: String,
        #[serde(default)]
        values: Vec<String>,
    },
}

#[derive(db::FromRow)]
struct Paragraph {
    block_key: String,
    body: String,
    draft_body: Option<String>,
}

#[derive(db::FromRow)]
struct Revision {
    id: i64,
    snapshot: Json<Value>,
}

type Overrides = BTreeMap<String, String>;

#[derive(PartialEq)]
struct Document {
    label: String,
    title: String,
    body: String,
}

impl Step {
    fn document(&self, overrides: &mut Overrides) -> Document {
        let mut paragraphs = Vec::new();
        for part in &self.parts {
            match part {
                Part::Widget(slot) => paragraphs.push(slot.clone()),
                Part::Text {
                    key,
                    text,
                    prefix,
                    values,
                } => {
                    let mut body = overrides.remove(key).unwrap_or_else(|| text.clone());
                    if body.is_empty() {
                        continue;
                    }
                    if !values.is_empty() {
                        body = body
                            .split_inclusive("}}")
                            .map(|part| {
                                let Some((before, token)) = part.rsplit_once("{{") else {
                                    return part.to_owned();
                                };
                                let Some(alias) = token
                                    .trim_end_matches("}}")
                                    .trim()
                                    .strip_prefix("value")
                                    .and_then(|n| n.parse::<usize>().ok())
                                    .and_then(|n| n.checked_sub(1))
                                    .and_then(|i| values.get(i))
                                else {
                                    return part.to_owned();
                                };
                                format!("{before}{{{{{alias}}}}}")
                            })
                            .collect();
                    }
                    paragraphs.push(format!("{prefix}{body}"));
                }
            }
        }
        Document {
            label: overrides
                .remove(&format!("inline-label-{}", self.key))
                .unwrap_or_else(|| self.label.clone()),
            title: overrides
                .remove(&format!("inline-heading-{}", self.key))
                .unwrap_or_else(|| self.title.clone()),
            body: paragraphs.join("\n\n"),
        }
    }
}

fn original_lessons() -> BTreeMap<String, Vec<Step>> {
    serde_json::from_str(include_str!(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/database/seeders/fundamentals.json"
    )))
    .expect("invalid fundamentals seed")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for (path, steps) in original_lessons() {
        let (concept, slug) = path.split_once('/').unwrap();
        let concept_id: i64 = db::table("concepts")
            .filter(col("slug").eq(concept))
            .value("id")
            .await?
            .unwrap();
        let page_id: i64 = db::table("concept_pages")
            .filter(col("concept_id").eq(concept_id) & col("slug").eq(slug))
            .value("id")
            .await?
            .unwrap();
        let rows: Vec<Paragraph> = db::table("content_blocks")
            .select(["block_key", "body", "draft_body"])
            .filter(col("concept_page_id").eq(page_id))
            .get()
            .await?;
        let mut published = Overrides::new();
        let mut drafts = Overrides::new();
        for row in &rows {
            published.insert(row.block_key.clone(), row.body.clone());
            drafts.insert(
                row.block_key.clone(),
                row.draft_body.as_ref().unwrap_or(&row.body).clone(),
            );
        }

        for (position, step) in steps.iter().enumerate() {
            let live = step.document(&mut published);
            let draft = step.document(&mut drafts);
            let changed = live != draft;
            let slots = crate::cms::extract_slots(&live.body);
            db::table("content_blocks")
                .insert(values! {
                    concept_page_id: page_id,
                    block_key: step.key.clone(),
                    position: position as i32,
                    label: live.label,
                    title: live.title,
                    body: live.body,
                    slots: Json(slots),
                    draft_label: changed.then_some(draft.label),
                    draft_title: changed.then_some(draft.title),
                    draft_body: changed.then_some(draft.body),
                    has_draft: changed,
                    created_at: laravel::now(),
                    updated_at: laravel::now(),
                })
                .await?;
        }
        // Figure captions and conditional instructions still have their own keys.
        for row in rows {
            if !published.contains_key(&row.block_key) {
                db::table("content_blocks")
                    .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(row.block_key))
                    .delete()
                    .await?;
            }
        }

        // Upgrade the representation of historical text too, so Restore works
        // without a legacy reader in the live application.
        let revisions: Vec<Revision> = db::table("content_revisions")
            .select(["id", "snapshot"])
            .filter(col("concept_page_id").eq(page_id))
            .get()
            .await?;
        for revision in revisions {
            let mut snapshot = revision.snapshot.0;
            let blocks = snapshot["blocks"].as_array_mut().expect("revision blocks");
            let mut old: Overrides = blocks
                .iter()
                .map(|b| {
                    (
                        b["block_key"].as_str().unwrap().to_owned(),
                        b["body"].as_str().unwrap().to_owned(),
                    )
                })
                .collect();
            let mut next = Vec::new();
            for (position, step) in steps.iter().enumerate() {
                let doc = step.document(&mut old);
                next.push(json!({
                    "position": position,
                    "block_key": step.key,
                    "title": doc.title,
                    "label": doc.label,
                    "body": doc.body,
                }));
            }
            next.extend(
                blocks
                    .drain(..)
                    .filter(|b| old.contains_key(b["block_key"].as_str().unwrap())),
            );
            *blocks = next;
            db::table("content_revisions")
                .filter(col("id").eq(revision.id))
                .update(values! { snapshot: Json(snapshot) })
                .await?;
        }
    }
    Ok(())
}

#[test]
fn fundamentals_conversion_preserves_text_edits_and_leaves_captions_alone() {
    let lessons = original_lessons();
    let steps = &lessons["degrees-of-freedom/free-values"];
    let mut overrides = Overrides::from([
        ("inline-label-sample-mean".into(), "My label".into()),
        ("inline-heading-sample-mean".into(), "My heading".into()),
        ("inline-freedom-we-often-don-t-know".into(), String::new()),
        (
            "inline-freedom-we-calculate-a-mean-of".into(),
            "One.\n\nTwo {{ value1 }} {{value2}}.".into(),
        ),
        ("inline-heading-deviation-of-point".into(), "My caption".into()),
    ]);
    let doc = steps[1].document(&mut overrides);
    assert_eq!(doc.label, "My label");
    assert_eq!(doc.title, "My heading");
    assert!(doc.body.starts_with("{{sampleControls}}"));
    assert!(doc.body.contains("One.\n\nTwo {{sampleMean}} {{unit}}."));
    assert_eq!(overrides.len(), 1);
    assert_eq!(overrides["inline-heading-deviation-of-point"], "My caption");
}
