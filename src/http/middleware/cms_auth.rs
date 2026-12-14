use laravel::config::Section;
use laravel::http::{Next, middleware};
use laravel::prelude::*;
use serde_json::json;

use crate::config::cms::Cms;

pub const CMS_SESSION_KEY: &str = "cms_authenticated";

/// Only direct requests on the development machine can bypass the browser login.
/// A public tunnel also reaches the app through a loopback proxy.
pub fn is_local_editor(request: &Request) -> bool {
    laravel::config().app.env.is_local()
        && request.ip().is_loopback()
        && matches!(request.host().as_str(), "localhost" | "127.0.0.1" | "[::1]" | "::1")
        && ["forwarded", "x-forwarded-for", "x-forwarded-host", "cf-connecting-ip"]
            .iter()
            .all(|name| request.header(*name).is_none())
}

pub fn is_editor(request: &Request) -> bool {
    is_local_editor(request)
        || request
            .session()
            .ok()
            .and_then(|s| s.get::<bool>(CMS_SESSION_KEY))
            .unwrap_or(false)
}

/// Redirects unauthenticated browsers on `/admin` routes to `/admin/login`.
#[middleware]
pub async fn require_cms_session(request: Request, next: Next) -> laravel::Result<Response> {
    if !is_editor(&request) {
        return Ok(Redirect::to("/admin/login").into_response());
    }

    Ok(next.run(request).await)
}

/// Requires `Authorization: Bearer <CMS_ADMIN_TOKEN>` on `/mcp` requests.
#[middleware]
pub async fn require_mcp_token(cms: Section<Cms>, request: Request, next: Next) -> Response {
    let bearer = request
        .header("authorization")
        .and_then(|value| value.strip_prefix("Bearer ").or_else(|| value.strip_prefix("bearer ")));

    if !bearer.is_some_and(|token| cms.verify_token(token)) {
        return Json(json!({
            "jsonrpc": "2.0",
            "error": {
                "code": -32001,
                "message": "Unauthorized: valid Bearer token required."
            },
            "id": null
        }))
        .with_status(StatusCode::UNAUTHORIZED)
        .with_header("www-authenticate", "Bearer realm=\"gauss-mcp\"");
    }

    next.run(request).await
}
