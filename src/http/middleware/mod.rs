mod cms_auth;
mod handle_inertia_requests;

use laravel::http::{Next, middleware};
use laravel::prelude::*;

pub use cms_auth::{CMS_SESSION_KEY, is_editor, is_local_editor, require_cms_session, require_mcp_token};
pub use handle_inertia_requests::HandleInertiaRequests;

#[middleware]
pub async fn tunnel_asset_reload(request: Request, next: Next) -> Response {
    // Inertia builds asset reloads from Herd’s internal Host instead of the HTTPS tunnel.
    if request.header("x-inertia").is_none()
        || request.header("x-forwarded-host").is_none()
        || !is_local_editor(&request)
    {
        return next.run(request).await;
    }

    let uri = request.uri().clone();
    let response = next.run(request).await;
    if response.status() == StatusCode::CONFLICT
        && response.headers().contains_key("x-inertia-version")
        && response.headers().contains_key("x-inertia-location")
    {
        let config = laravel::config();
        let origin = config.app.url.trim_end_matches('/');
        let path = uri.path_and_query().map_or("/", |path| path.as_str());
        return response.with_header("x-inertia-location", format!("{origin}{path}"));
    }
    response
}
