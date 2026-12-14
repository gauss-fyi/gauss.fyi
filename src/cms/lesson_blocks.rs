use std::collections::{BTreeMap, BTreeSet};
use std::sync::LazyLock;

use serde::{Deserialize, Serialize};

use super::extract_slots;
use crate::models::{ConceptPage, ContentBlock};

#[derive(Deserialize)]
pub(super) struct Template {
    pub key: String,
    pub body: String,
    kind: String,
    #[serde(default)]
    pub allow_empty: bool,
}

pub(super) fn templates(concept: &str, page: &str) -> &'static [Template] {
    static CATALOG: LazyLock<BTreeMap<String, Vec<Template>>> = LazyLock::new(|| {
        serde_json::from_str(include_str!("../../resources/lesson-blocks.json")).expect("invalid lesson blocks")
    });
    CATALOG
        .get(&format!("{concept}/{page}"))
        .map(Vec::as_slice)
        .unwrap_or_default()
}

// A lesson can have editable text before its first database write.
#[derive(Clone, Debug, Serialize)]
pub struct EditorBlock {
    pub id: Option<i64>,
    pub concept_page_id: i64,
    pub block_key: String,
    pub position: i32,
    pub label: String,
    pub title: String,
    pub body: String,
    pub draft_label: Option<String>,
    pub draft_title: Option<String>,
    pub draft_body: Option<String>,
    pub slots: Vec<String>,
    pub has_draft: bool,
    pub created_at: laravel::time::Timestamp,
    pub updated_at: laravel::time::Timestamp,
    #[serde(skip)]
    pub(super) stored: Option<ContentBlock>,
}

pub(super) async fn editor_blocks(concept: &str, page: &ConceptPage) -> laravel::Result<Vec<EditorBlock>> {
    let stored = ContentBlock::query()
        .filter(ContentBlock::concept_page_id.eq(page.id))
        .order_by(ContentBlock::position.asc())
        .get()
        .await?;
    let defaults = templates(concept, &page.slug);
    let keys: BTreeSet<_> = defaults.iter().map(|t| t.key.as_str()).collect();
    let mut blocks = Vec::new();
    let mut overrides = BTreeMap::new();

    for block in stored {
        if keys.contains(block.block_key.as_str()) {
            overrides.insert(block.block_key.clone(), block);
        } else {
            blocks.push(EditorBlock::from(block));
        }
    }
    for template in defaults {
        let position = blocks.len() as i32;
        let mut block = if let Some(stored) = overrides.remove(&template.key) {
            EditorBlock::from(stored)
        } else {
            EditorBlock {
                id: None,
                concept_page_id: page.id,
                block_key: template.key.clone(),
                position,
                label: template.kind.clone(),
                title: template.kind.clone(),
                body: template.body.clone(),
                draft_label: None,
                draft_title: None,
                draft_body: None,
                slots: extract_slots(&template.body),
                has_draft: false,
                created_at: page.created_at,
                updated_at: page.updated_at,
                stored: None,
            }
        };
        block.position = position;
        blocks.push(block);
    }
    Ok(blocks)
}

impl From<ContentBlock> for EditorBlock {
    fn from(block: ContentBlock) -> Self {
        Self {
            id: Some(block.id),
            concept_page_id: block.concept_page_id,
            block_key: block.block_key.clone(),
            position: block.position,
            label: block.label.clone(),
            title: block.title.clone(),
            body: block.body.clone(),
            draft_label: block.draft_label.clone(),
            draft_title: block.draft_title.clone(),
            draft_body: block.draft_body.clone(),
            slots: block.slots.0.clone(),
            has_draft: block.has_draft,
            created_at: block.created_at,
            updated_at: block.updated_at,
            stored: Some(block),
        }
    }
}
