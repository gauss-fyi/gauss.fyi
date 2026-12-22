use laravel::http::client;
use laravel::prelude::*;
use serde_json::{Value, json};

use super::{admin_pages::PageRouteParams, concepts::DraftQuery};
use crate::{cms, http::middleware::is_local_editor, models::Concept, routes::lesson_urls};

pub async fn show(
    Params(params): Params<PageRouteParams>,
    Query(query): Query<DraftQuery>,
    request: Request,
) -> laravel::Result<Response> {
    laravel::abort_if(!is_local_editor(&request), 404)?;
    let draft = query.draft.as_deref() == Some("1");
    let (path, local) = if params.concept == "site" && params.page == "about" {
        let page = cms::load_site_page("about", draft).await?.or_abort(404)?;
        ("/about".to_owned(), json!({"blocks": page.blocks}))
    } else {
        let concept = Concept::query()
            .filter(Concept::slug.eq(&params.concept))
            .first_or_fail()
            .await?;
        laravel::abort_if(!concept.simulations.contains(&params.page), 404)?;
        let page = cms::load_concept_content(concept.id, draft)
            .await?
            .remove(&params.page)
            .or_abort(404)?;
        (
            lesson_urls::path(&concept.slug, &params.page),
            json!({"title": concept.title, "summary": concept.summary, "page": page}),
        )
    };

    let url = format!("https://gauss.fyi{path}");
    let response = client::get(&url).timeout(8.seconds()).await.ok().or_abort(502)?;
    let production = if response.status() == 404 {
        None
    } else {
        laravel::abort_if(!response.successful(), 502)?;
        Some(published_copy(&response.text(), &params).or_abort(502)?)
    };
    Ok(Json(json!({"url": url, "local": local, "production": production}))
        .into_response()
        .with_header("cache-control", "private, no-store"))
}

// Read only the public Inertia payload. Never forward a local session, preview query, or draft to gauss.fyi.
fn published_copy(html: &str, params: &PageRouteParams) -> Option<Value> {
    let (_, script) = html.split_once(r#"<script data-page="app" type="application/json">"#)?;
    let (data, _) = script.split_once("</script>")?;
    let data: Value = serde_json::from_str(data).ok()?;
    let props = &data["props"];
    if props["previewingDraft"] != false {
        return None;
    }
    if params.concept == "site" {
        let page: cms::SitePage = serde_json::from_value(props["page"].clone()).ok()?;
        return Some(json!({"blocks": page.blocks}));
    }
    let concept = &props["concept"];
    if concept["slug"] != params.concept || props["simulation"] != params.page {
        return None;
    }
    let page: cms::ResolvedPage = serde_json::from_value(props["content"][&params.page].clone()).ok()?;
    Some(json!({"title": concept["title"].as_str()?, "summary": concept["summary"].as_str()?, "page": page}))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_only_the_requested_public_lesson() {
        let params = PageRouteParams {
            concept: "confidence-intervals".into(),
            page: "mean".into(),
        };
        let html = r#"<script data-page="app" type="application/json">{"props":{
            "previewingDraft":false,"concept":{"slug":"confidence-intervals","title":"CI","summary":"Intro"},
            "simulation":"mean","content":{"mean":{"title":null,"summary":null,"has_draft":false,
            "blocks":{"step-1":{"label":"one","title":"A","body":"Live copy"}}},"other":{}}
        }}</script>"#;
        let copy = published_copy(html, &params).unwrap();
        assert_eq!(copy["page"]["blocks"]["step-1"]["body"], "Live copy");
        assert!(published_copy(&html.replace("false", "true"), &params).is_none());
        assert!(published_copy(&html.replace("confidence-intervals", "another"), &params).is_none());
        assert!(published_copy(&html.replace("\"mean\"", "\"wrong\""), &params).is_none());
        assert!(published_copy("<html>Not available</html>", &params).is_none());
    }
}
