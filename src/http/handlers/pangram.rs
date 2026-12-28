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
    check(params, query, Check::Status).await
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
    let expected = copy_hash(&request)?;
    let score: PangramScore = request.validate().await?;
    check(params, query, Check::Save(expected, score.percent)).await
}

pub async fn anagram(
    Params(params): Params<PageRouteParams>,
    Query(query): Query<DraftQuery>,
    request: Request,
) -> laravel::Result<Response> {
    laravel::abort_if(!is_local_editor(&request), 404)?;
    let expected = copy_hash(&request)?;
    // Load only one copy of the local CPU model at a time.
    static MODEL: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(1);
    let _permit = MODEL.try_acquire().ok().or_abort(429)?;
    check(params, query, Check::Anagram(expected)).await
}

fn copy_hash(request: &Request) -> laravel::Result<&str> {
    let expected = request.header("x-pangram-text").or_abort(400)?;
    laravel::abort_if(
        expected.len() != 64 || !expected.bytes().all(|c| c.is_ascii_hexdigit()),
        400,
    )?;
    Ok(expected)
}

enum Check<'a> {
    Status,
    Save(&'a str, f64),
    Anagram(&'a str),
}

async fn check(params: PageRouteParams, query: DraftQuery, action: Check<'_>) -> laravel::Result<Response> {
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
    if let Check::Save(hash, percent) = action {
        input["percent"] = json!(percent);
        input["expected"] = json!(hash);
    }
    let script = if let Check::Anagram(hash) = action {
        input["expected"] = json!(hash);
        ".agents/skills/writing/scripts/anagram.mjs"
    } else {
        ".agents/skills/writing/scripts/pangram.mjs"
    };
    let status = local_status(script, input).await.ok().or_abort(503)?;
    Ok(Json(status)
        .into_response()
        .with_header("cache-control", "private, no-store"))
}

async fn local_status(script: &str, input: Value) -> std::io::Result<Value> {
    let mut child = Command::new("node")
        .args([script, "--browser"])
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
