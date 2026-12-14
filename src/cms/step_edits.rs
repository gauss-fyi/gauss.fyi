use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use super::{BlockInput, extract_slots, find_page, record_revision, validate_block_slots};
use crate::models::ContentBlock;

#[laravel::input]
#[validate(anyone)]
pub struct StepEdit {
    pub previous: BlockInput,
    pub step: BlockInput,
}

async fn step_block(page_id: i64, key: &str) -> laravel::Result<ContentBlock> {
    laravel::abort_if(key.starts_with("inline-"), 404)?;
    ContentBlock::query()
        .filter(ContentBlock::concept_page_id.eq(page_id) & ContentBlock::block_key.eq(key))
        .first()
        .await?
        .or_abort(404)
}

pub async fn editable_step(concept: &str, slug: &str, key: &str) -> laravel::Result<ContentBlock> {
    let (_, page) = find_page(concept, slug).await?.or_abort(404)?;
    step_block(page.id, key).await
}

// A standalone placeholder can render a table, chart or controls. Putting one
// inside a paragraph would produce invalid HTML and break hydration.
pub(super) fn keeps_widgets(previous: &str, body: &str) -> bool {
    let widgets = |text: &str| {
        let mut names: Vec<_> = text
            .split("\n\n")
            .filter_map(|p| {
                let name = p.trim().strip_prefix("{{")?.strip_suffix("}}")?.trim();
                (!name.contains(['{', '}'])).then(|| name.to_owned())
            })
            .collect();
        names.sort();
        names
    };
    let expected = widgets(previous);
    expected.is_empty()
        || (expected == widgets(body)
            && extract_slots(body)
                .iter()
                .filter(|slot| expected.contains(slot))
                .count()
                == expected.len())
}

pub async fn publish_step(concept: &str, slug: &str, key: &str, edit: StepEdit) -> laravel::Result<()> {
    let (_, mut page) = find_page(concept, slug).await?.or_abort(404)?;
    let page_id = page.id;
    db::transaction(async |_| {
        db::table("concept_pages")
            .filter(db::col("id").eq(page_id))
            .lock_for_update()
            .value::<i64>("id")
            .await?
            .or_abort(404)?;
        let mut block = step_block(page_id, key).await?;
        let old = &edit.previous;
        let next = &edit.step;
        laravel::abort_if(
            block.has_draft
                || old.block_key != key
                || old.body() != block.body.trim()
                || old.title() != block.title.trim()
                || old.label() != block.label.trim(),
            409,
        )?;
        let body = next.body();
        laravel::abort_if(
            next.block_key != key
                || next.title().is_empty()
                || next.label().is_empty()
                || next.title().chars().count() > 255
                || next.label().chars().count() > 255
                || body.is_empty()
                || body.chars().count() > 50000
                || !keeps_widgets(&block.body, &body)
                || validate_block_slots(key, next.title(), &body, &block.slots).is_err(),
            422,
        )?;
        update!(block {
            label: next.label().to_owned(),
            title: next.title().to_owned(),
            body: body
        })
        .await?;
        update!(page {
            published_at: Some(laravel::now())
        })
        .await?;
        record_revision(page_id, "publish", "web", Some(format!("Inline edit of {key}")), false).await?;
        Ok(())
    })
    .await
}
