use std::process::Stdio;

use laravel::prelude::*;
use serde_json::{Value, json};
use tokio::io::AsyncWriteExt;
use tokio::process::Command;

use super::{admin_pages::PageRouteParams, concepts::DraftQuery};
use crate::{cms, http::middleware::is_local_editor, models::Concept, routes::lesson_urls};

pub async fn show(
    Params(params): Params<PageRouteParams>,
    Query(query): Query<DraftQuery>,
    request: Request,
) -> laravel::Result<Response> {
    laravel::abort_if(!is_local_editor(&request), 404)?;
    check(params, query, None).await
}

#[laravel::input]
#[validate(anyone)]
pub struct PangramScore {
    #[validate(required, min_value(0), max_value(100))]
    pub percent: f64,
}

pub async fn store(
    Params(params): Params<PageRouteParams>,
    Query(query): Query<DraftQuery>,
    request: Request,
) -> laravel::Result<Response> {
    laravel::abort_if(!is_local_editor(&request), 404)?;
    let expected = request.header("x-pangram-text").or_abort(400)?;
    laravel::abort_if(
        expected.len() != 64 || !expected.bytes().all(|c| c.is_ascii_hexdigit()),
        400,
    )?;
    let score: PangramScore = request.validate().await?;
    check(params, query, Some((expected, score.percent))).await
}

async fn check(params: PageRouteParams, query: DraftQuery, result: Option<(&str, f64)>) -> laravel::Result<Response> {
    let draft = query.draft.as_deref() == Some("1");
    // Resolve the copy here so the browser can only request a check of a saved page.
    let (mut path, props) = if params.concept == "site" && params.page == "about" {
        let page = cms::load_site_page("about", draft).await?.or_abort(404)?;
        ("/about".to_owned(), json!({"page": page, "previewingDraft": draft}))
    } else {
        let concept = Concept::query()
            .filter(Concept::slug.eq(&params.concept))
            .first_or_fail()
            .await?;
        laravel::abort_if(!concept.simulations.contains(&params.page), 404)?;
        let content = cms::load_concept_content(concept.id, draft).await?;
        (
            lesson_urls::path(&params.concept, &params.page),
            json!({"concept": concept, "simulation": params.page, "content": content, "previewingDraft": draft}),
        )
    };
    if draft {
        path.push_str("?draft=1");
    }
    let mut input = json!({"path": path, "props": props});
    if let Some((hash, percent)) = result {
        input["percent"] = json!(percent);
        input["expected"] = json!(hash);
    }
    let status = local_status(input).await.ok().or_abort(503)?;
    Ok(Json(status)
        .into_response()
        .with_header("cache-control", "private, no-store"))
}

async fn local_status(input: Value) -> std::io::Result<Value> {
    let mut child = Command::new("node")
        .args([".agents/skills/writing/scripts/pangram.mjs", "--browser"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let mut stdin = child.stdin.take().expect("piped stdin");
    stdin.write_all(&serde_json::to_vec(&input)?).await?;
    drop(stdin);
    let output = child.wait_with_output().await?;
    Ok(serde_json::from_slice(&output.stdout)?)
}
