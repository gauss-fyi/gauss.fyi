use laravel::head;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Deserialize;

use crate::cms;
use crate::features;
use crate::http::handlers::concepts::DraftQuery;
use crate::http::middleware::is_editor;
use crate::models::Concept;

#[derive(Deserialize)]
pub struct SimulationParams {
    simulation: String,
}

/// One simulation of a concept page, such as `/concepts/normal-distributions-in-nature/genetics`.
pub async fn show(
    concept: Concept,
    Params(params): Params<SimulationParams>,
    Query(query): Query<DraftQuery>,
    request: Request,
) -> laravel::Result<Page> {
    render(concept, &params.simulation, query, request).await
}

pub async fn render(concept: Concept, simulation: &str, query: DraftQuery, request: Request) -> laravel::Result<Page> {
    let previewing_draft = is_editor(&request) && query.draft.as_deref() == Some("1");
    laravel::abort_if(
        !previewing_draft && !features::is_topic_enabled(&concept.slug).await?,
        404,
    )?;
    laravel::abort_if(!concept.simulations.iter().any(|s| s == simulation), 404)?;

    let content = cms::load_concept_content(concept.id, previewing_draft).await?;
    head::merge(cms::simulation_head(&concept, simulation, &content));

    Ok(inertia::render(
        concept.component.clone(),
        props! {
            concept,
            simulation,
            exploration => None::<()>,
            content,
            previewingDraft => previewing_draft,
        },
    ))
}
