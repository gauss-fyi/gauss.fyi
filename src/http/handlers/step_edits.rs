use laravel::prelude::*;
use serde::Deserialize;
use serde_json::json;

use crate::cms::{self, StepEdit};

#[derive(Deserialize)]
pub struct StepParams {
    pub concept: String,
    pub page: String,
    pub step: String,
}

pub async fn edit(Params(params): Params<StepParams>) -> laravel::Result<Response> {
    let block = cms::editable_step(&params.concept, &params.page, &params.step).await?;
    Ok(Json(block)
        .into_response()
        .with_header("cache-control", "private, no-store"))
}

pub async fn update(Params(params): Params<StepParams>, Valid(edit): Valid<StepEdit>) -> laravel::Result<Response> {
    cms::publish_step(&params.concept, &params.page, &params.step, edit).await?;
    Ok(Json(json!({"published":true})).into_response())
}
