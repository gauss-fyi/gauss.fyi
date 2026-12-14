use laravel::prelude::*;
use serde_json::json;

use super::admin_pages::PageRouteParams;
use crate::cms::{self, InlineEdit};

/// Only the authenticated editor group can publish an individual piece of text.
pub async fn update(
    Params(params): Params<PageRouteParams>,
    Valid(edit): Valid<InlineEdit>,
) -> laravel::Result<Response> {
    cms::publish_inline(&params.concept, &params.page, edit).await?;
    Ok(Json(json!({ "published": true })).into_response())
}
