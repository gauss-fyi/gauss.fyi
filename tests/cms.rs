use app::models::{Concept, ConceptPage, ContentRevision};
use laravel::testing::prelude::*;
use serde_json::{Value, json};

const TEST_TOKEN: &str = "vault-test-token-12345";

fn cms_app() -> Application {
    app::testing::configure()
        .with_env("CMS_ADMIN_TOKEN", TEST_TOKEN)
        .create()
}

fn locked_app() -> Application {
    app::testing::configure().with_env("CMS_ADMIN_TOKEN", "").create()
}

fn local_app() -> Application {
    preview_app("local")
}

fn production_app() -> Application {
    preview_app("production")
}

fn preview_app(environment: &'static str) -> Application {
    // Exercise login redirects without touching a development database.
    app::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([
            ("APP_ENV", environment),
            ("APP_URL", "https://gauss-worktree.pequod.dev"),
            ("TRUSTED_PROXIES", ""),
            ("SESSION_DRIVER", "memory"),
            ("CACHE_STORE", "memory"),
            ("FEATURE_STORE", "memory"),
            ("CMS_ADMIN_TOKEN", ""),
            ("INERTIA_SSR", "false"),
        ])
        .create()
}

#[laravel::test(app = production_app)]
async fn even_signed_in_editors_cannot_use_pangram_in_production(app: Application) {
    let url = "/admin/concepts/normal-distribution/bell-curve/pangram";
    let session = json!({"cms_authenticated": true});
    app.get(url).with_session(session.clone()).await.assert_not_found();
    app.post(url).with_session(session.clone()).await.assert_not_found();
    app.post("/admin/concepts/normal-distribution/bell-curve/anagram")
        .with_session(session)
        .await
        .assert_not_found();
}

#[laravel::test(app = local_app)]
async fn local_pangram_submission_requires_the_copy_fingerprint(app: Application) {
    app.post("/admin/concepts/normal-distribution/bell-curve/pangram")
        .header("host", "localhost:8100")
        .with_ip([127, 0, 0, 1])
        .await
        .assert_status(StatusCode::BAD_REQUEST);
}

#[laravel::test(app = local_app)]
async fn anagram_requires_the_saved_text_fingerprint(app: Application) {
    let url = "/admin/concepts/normal-distribution/bell-curve/anagram";
    app.post(url)
        .header("host", "localhost:8100")
        .with_ip([127, 0, 0, 1])
        .await
        .assert_status(StatusCode::BAD_REQUEST);
}

#[laravel::test(app = local_app)]
async fn pangram_scores_must_be_percentages(app: Application) {
    for percent in [json!(-1), json!(100.1), json!(null)] {
        app.post("/admin/concepts/normal-distribution/bell-curve/pangram")
            .header("host", "localhost:8100")
            .header("x-pangram-text", "a".repeat(64))
            .with_ip([127, 0, 0, 1])
            .json(json!({"percent":percent}))
            .await
            .assert_unprocessable();
    }
}

#[laravel::test(app = local_app)]
async fn direct_local_editor_needs_no_token_and_mcp_stays_locked(app: Application) {
    let local = [127, 0, 0, 1];
    app.get("/admin/login")
        .header("host", "localhost:8100")
        .with_ip(local)
        .await
        .assert_redirect_to("/admin");
    app.post("/mcp")
        .with_ip(local)
        .json(json!({}))
        .await
        .assert_status(StatusCode::UNAUTHORIZED);
}

#[laravel::test(app = local_app)]
async fn stale_inertia_tabs_reload_on_the_configured_https_tunnel(app: Application) {
    app.get("/concepts/standard-deviation/spread?draft=1")
        .with_ip([127, 0, 0, 1])
        .header("host", "gauss-worktree.test")
        .header("x-forwarded-host", "gauss-worktree.pequod.dev")
        .header("x-forwarded-proto", "http")
        .header("x-inertia", "true")
        .header("x-inertia-version", "before-rebuild")
        .await
        .assert_status(StatusCode::CONFLICT)
        .assert_header(
            "x-inertia-location",
            "https://gauss-worktree.pequod.dev/concepts/standard-deviation/spread?draft=1",
        );
}

#[laravel::test(app = local_app)]
async fn configured_dev_tunnel_skips_the_second_login_only_for_the_browser(app: Application) {
    let proxy = [127, 0, 0, 1];
    let host = "gauss-worktree.pequod.dev";
    app.get("/admin/login")
        .with_ip(proxy)
        .header("x-forwarded-host", host)
        .header("x-forwarded-for", "192.0.2.1")
        .await
        .assert_redirect_to("/admin");
    app.post("/mcp")
        .with_ip(proxy)
        .header("x-forwarded-host", host)
        .json(json!({}))
        .await
        .assert_status(StatusCode::UNAUTHORIZED);
    app.get("/admin")
        .with_ip(proxy)
        .header("x-forwarded-host", "gauss-another.pequod.dev")
        .await
        .assert_redirect_to("/admin/login");
    app.get("/admin")
        .with_ip([192, 0, 2, 1])
        .header("x-forwarded-host", host)
        .await
        .assert_redirect_to("/admin/login");
}

#[laravel::test(app = local_app)]
async fn other_proxied_and_remote_requests_still_need_a_login(app: Application) {
    app.get("/admin")
        .with_ip([192, 0, 2, 1])
        .await
        .assert_redirect_to("/admin/login");
    app.get("/admin")
        .with_ip([127, 0, 0, 1])
        .header("host", "preview.example.org")
        .await
        .assert_redirect_to("/admin/login");
    app.get("/admin")
        .with_ip([127, 0, 0, 1])
        .header("host", "localhost")
        .header("cf-connecting-ip", "192.0.2.1")
        .await
        .assert_redirect_to("/admin/login");
}

#[laravel::test(app = production_app)]
async fn production_requires_login_even_with_the_same_preview_url(app: Application) {
    app.get("/admin")
        .with_ip([127, 0, 0, 1])
        .header("x-forwarded-host", "gauss-worktree.pequod.dev")
        .await
        .assert_redirect_to("/admin/login");
}

#[laravel::test(app = locked_app)]
async fn loopback_alone_does_not_unlock_other_environments(app: Application) {
    app.get("/admin")
        .with_ip([127, 0, 0, 1])
        .header("host", "localhost")
        .await
        .assert_redirect_to("/admin/login");
}

#[laravel::test(app = cms_app)]
async fn admin_routes_require_a_valid_token_session(app: Application) {
    app.get("/admin").await.assert_redirect_to("/admin/login");
    app.get("/admin/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_redirect_to("/admin/login");

    // Wrong token is rejected.
    let failed = app.post("/admin/login").form([("token", "wrong-token")]).await;
    failed.assert_redirect_to("/admin/login");
    app.get("/admin")
        .with_cookies_from(&failed)
        .await
        .assert_redirect_to("/admin/login");

    // Valid token signs in and grants access to the dashboard and editor.
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    signed_in.assert_redirect_to("/admin");

    app.get("/admin")
        .with_cookies_from(&signed_in)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/Index")
        .has_count("series", 31);

    app.get("/admin/concepts/normal-distributions-in-nature/genetics")
        .with_cookies_from(&signed_in)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/EditPage")
        .equals("concept.slug", "normal-distributions-in-nature")
        .equals("page.slug", "genetics")
        .has_count("blocks", 9);

    // Signing out invalidates the session and locks `/admin` again.
    let signed_out = app.post("/admin/logout").with_cookies_from(&signed_in).await;
    signed_out.assert_redirect_to("/admin/login");
    app.get("/admin")
        .with_cookies_from(&signed_out)
        .await
        .assert_redirect_to("/admin/login");
}

#[laravel::test(app = locked_app)]
async fn empty_token_keeps_admin_and_mcp_locked(app: Application) {
    app.post("/admin/login").form([("token", "")]).await.assert_redirect();
    app.get("/admin").await.assert_redirect_to("/admin/login");

    app.post("/mcp")
        .header("authorization", "Bearer ")
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {} }))
        .await
        .assert_status(StatusCode::UNAUTHORIZED);
}

#[laravel::test(app = cms_app)]
async fn saving_drafts_previewing_publishing_and_restoring_revisions_work_end_to_end(
    app: Application,
) -> laravel::Result<()> {
    // Public visitors never see draft mode even when passing ?draft=1.
    app.get("/concepts/normal-distributions-in-nature/genetics?draft=1")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("previewingDraft", false)
        .equals(
            "content.genetics.blocks.step-1.title",
            "How much of our height is genetic?",
        )
        .equals("content.genetics.blocks.step-2.label", "Gene variants and alleles")
        .equals("content.genetics.blocks.step-6.label", "Variant count matters");

    // Sign in as editor and carry the session cookie across requests.
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    signed_in.assert_redirect_to("/admin");

    // Save a draft edit to step-1 without publishing.
    app.put("/admin/concepts/normal-distributions-in-nature/genetics")
        .with_cookies_from(&signed_in)
        .json(json!({
            "note": "Test draft edit",
            "publish": false,
            "blocks": [
                {
                    "block_key": "step-1",
                    "position": 0,
                    "label": "Genes and height",
                    "title": "Draft heading for step one",
                    "body": "Updated draft paragraph with [@silventoinen2003]."
                }
            ]
        }))
        .await
        .assert_redirect_to("/admin/concepts/normal-distributions-in-nature/genetics");

    // Live public page still shows the published heading.
    app.get("/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("previewingDraft", false)
        .equals(
            "content.genetics.blocks.step-1.title",
            "How much of our height is genetic?",
        );

    // Editor preview with ?draft=1 shows the unpublished draft.
    app.get("/concepts/normal-distributions-in-nature/genetics?draft=1")
        .with_cookies_from(&signed_in)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("previewingDraft", true)
        .equals("content.genetics.blocks.step-1.title", "Draft heading for step one");

    // Unknown {{slot}} placeholders are rejected and flash an error without saving.
    app.put("/admin/concepts/normal-distributions-in-nature/genetics")
        .with_cookies_from(&signed_in)
        .json(json!({
            "publish": false,
            "blocks": [
                {
                    "block_key": "step-2",
                    "position": 1,
                    "label": "Two copies",
                    "title": "Each person carries two copies",
                    "body": "Broken placeholder {{doesNotExist}}."
                }
            ]
        }))
        .await
        .assert_redirect_to("/admin/concepts/normal-distributions-in-nature/genetics")
        .assert_session_present("error");

    // Publish the pending draft.
    app.post("/admin/concepts/normal-distributions-in-nature/genetics/publish")
        .with_cookies_from(&signed_in)
        .json(json!({ "note": "Ship step 1 update" }))
        .await
        .assert_redirect_to("/admin/concepts/normal-distributions-in-nature/genetics");

    app.get("/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("content.genetics.blocks.step-1.title", "Draft heading for step one");

    // Publish a second change, then restore the earlier revision back into draft.
    app.put("/admin/concepts/normal-distributions-in-nature/genetics")
        .with_cookies_from(&signed_in)
        .json(json!({
            "note": "Second published version",
            "publish": true,
            "blocks": [
                {
                    "block_key": "step-1",
                    "position": 0,
                    "label": "Genes and height",
                    "title": "Second published heading",
                    "body": "Second version body."
                }
            ]
        }))
        .await
        .assert_redirect_to("/admin/concepts/normal-distributions-in-nature/genetics");

    let concept = Concept::query()
        .filter(Concept::slug.eq("normal-distributions-in-nature"))
        .first_or_fail()
        .await?;
    let page = ConceptPage::query()
        .filter(ConceptPage::concept_id.eq(concept.id) & ConceptPage::slug.eq("genetics"))
        .first_or_fail()
        .await?;
    let revisions = ContentRevision::query()
        .filter(ContentRevision::concept_page_id.eq(page.id))
        .order_by(ContentRevision::id.asc())
        .get()
        .await?;
    assert!(revisions.len() >= 3);
    let first_publish = revisions.iter().find(|r| r.action == "publish").unwrap();

    app.post(format!(
        "/admin/concepts/normal-distributions-in-nature/genetics/revisions/{}/restore",
        first_publish.id
    ))
    .with_cookies_from(&signed_in)
    .json(json!({ "publish": false }))
    .await
    .assert_redirect_to("/admin/concepts/normal-distributions-in-nature/genetics");

    // Restoring to draft leaves live on "Second published heading" and puts the earlier heading in draft.
    app.get("/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("content.genetics.blocks.step-1.title", "Second published heading");

    app.get("/concepts/normal-distributions-in-nature/genetics?draft=1")
        .with_cookies_from(&signed_in)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("content.genetics.blocks.step-1.title", "Draft heading for step one");

    Ok(())
}

#[laravel::test(app = cms_app)]
async fn mcp_endpoint_authenticates_and_runs_cms_tools(app: Application) {
    // Missing Bearer token returns 401.
    app.post("/mcp")
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {} }))
        .await
        .assert_status(StatusCode::UNAUTHORIZED);

    let auth = format!("Bearer {TEST_TOKEN}");

    // Initialize + tools/list succeed.
    let init: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {} }))
        .await
        .assert_ok()
        .json();
    assert_eq!(init["result"]["serverInfo"]["name"], "gauss-cms");

    let listed: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {} }))
        .await
        .assert_ok()
        .json();
    assert!(listed["result"]["tools"].as_array().unwrap().len() >= 9);

    // Read a seeded page via get_page.
    let fetched: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "get_page",
                "arguments": {
                    "concept_slug": "normal-distributions-in-nature",
                    "page_slug": "measurement"
                }
            }
        }))
        .await
        .assert_ok()
        .json();
    assert_eq!(fetched["result"]["isError"], false);
    let page_json: Value = serde_json::from_str(fetched["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(page_json["blocks"].as_array().unwrap().len(), 10);
    assert_eq!(
        page_json["blocks"][9]["block_key"],
        "inline-measurement-here-the-average-of-sightings"
    );

    // Save a draft via MCP, verify search_prose finds it, then publish it via MCP.
    let drafted: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {
                "name": "save_page_draft",
                "arguments": {
                    "concept_slug": "normal-distributions-in-nature",
                    "page_slug": "measurement",
                    "note": "MCP prose polish",
                    "publish": false,
                    "blocks": [
                        {
                            "block_key": "step-1",
                            "label": "True position",
                            "title": "A star has one exact true position",
                            "body": "Edited via MCP with a unique phrase xylophone-parsec."
                        }
                    ]
                }
            }
        }))
        .await
        .assert_ok()
        .json();
    assert_eq!(drafted["result"]["isError"], false);

    let search: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {
                "name": "search_prose",
                "arguments": { "query": "xylophone-parsec" }
            }
        }))
        .await
        .assert_ok()
        .json();
    let hits: Value = serde_json::from_str(search["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(hits.as_array().unwrap().len(), 1);
    assert_eq!(hits[0]["is_draft"], true);

    // Publish via MCP and confirm the live page reflects it immediately.
    let published: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 6,
            "method": "tools/call",
            "params": {
                "name": "publish_page",
                "arguments": {
                    "concept_slug": "normal-distributions-in-nature",
                    "page_slug": "measurement",
                    "note": "Publish MCP polish"
                }
            }
        }))
        .await
        .assert_ok()
        .json();
    assert_eq!(published["result"]["isError"], false);

    app.get("/concepts/normal-distributions-in-nature/measurement")
        .await
        .assert_ok()
        .assert_inertia()
        .equals(
            "content.measurement.blocks.step-1.title",
            "A star has one exact true position",
        );

    // Confirm MCP recorded revisions with source = "mcp".
    let revs: Value = app
        .post("/mcp")
        .header("authorization", &auth)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": {
                "name": "list_revisions",
                "arguments": {
                    "concept_slug": "normal-distributions-in-nature",
                    "page_slug": "measurement"
                }
            }
        }))
        .await
        .assert_ok()
        .json();
    let rev_list: Value = serde_json::from_str(revs["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(rev_list[0]["source"], "mcp");
    assert_eq!(rev_list[0]["action"], "publish");
}

#[laravel::test(app = cms_app)]
async fn every_concept_page_has_valid_editable_blocks(app: Application) -> laravel::Result<()> {
    let expected = [
        ("standard-deviation", "spread", 5),
        ("covariance", "paired-data", 7),
        ("correlation", "pearson", 6),
        ("degrees-of-freedom", "free-values", 5),
        ("normal-distribution", "bell-curve", 1),
        ("normal-curve", "formula", 7),
        ("student-t", "overview", 1),
        ("t-distribution", "formula", 7),
        ("why-t", "cat-whiskers", 2),
        ("why-t", "sampling-error", 6),
        ("why-t-draft", "sampling-error", 3),
        ("normal-distributions-in-nature", "genetics", 7),
        ("normal-distributions-in-nature", "measurement", 7),
        ("normal-distributions-in-nature", "diffusion", 8),
        ("sampling-distribution", "sample-means", 7),
        ("central-limit-theorem", "sample-means", 5),
        ("when-the-clt-fails", "examples", 3),
        ("binomial-distribution", "overview", 1),
        ("geometric-distribution", "overview", 1),
        ("poisson-distribution", "overview", 1),
        ("beta-distribution", "overview", 1),
        ("gamma-distribution", "overview", 1),
        ("chi-square-distribution", "overview", 1),
        ("weibull-distribution", "overview", 1),
        ("cauchy-distribution", "overview", 1),
        ("confidence-intervals", "mean", 3),
        ("p-values", "null-hypothesis", 3),
        ("sampling-distributions", "averages", 13),
        ("linear-regression", "heights", 10),
        ("interaction-effects", "blood-pressure", 6),
        ("odds-ratio-collapsibility", "trial", 8),
        ("marginalization", "treatment-study", 8),
        ("logit", "log-odds", 10),
        ("bayes-rule", "librarian-or-farmer", 8),
    ];

    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let series = app::cms::list_series().await?;
    for topic in &series {
        for page in &topic.pages {
            let slug = &topic.concept.slug;
            assert!(page.block_count > 0, "No editable text on {slug}/{}", page.slug);
            app.get(format!("/admin/concepts/{slug}/{}", page.slug))
                .with_cookies_from(&signed_in)
                .await
                .assert_inertia()
                .has_count("blocks", page.block_count);
        }
    }
    let mut destinations = std::collections::HashSet::new();
    for concept in app::features::visible_concepts().await? {
        if concept.simulations.len() > 1 {
            destinations.insert(concept.slug.clone());
        }
        for simulation in concept.simulations.iter() {
            destinations.insert(
                app::routes::lesson_urls::path(&concept.slug, simulation)
                    .trim_start_matches("/concepts/")
                    .to_owned(),
            );
        }
    }
    for (concept_slug, page_slug, expected_count) in expected {
        let editable = app::cms::load_editable_page(concept_slug, page_slug)
            .await?
            .unwrap_or_else(|| panic!("missing page {concept_slug}/{page_slug}"));
        assert_eq!(
            editable
                .blocks
                .iter()
                .filter(|block| !block.block_key.starts_with("inline-"))
                .count(),
            expected_count,
            "unexpected block count for {concept_slug}/{page_slug}"
        );

        for block in &editable.blocks {
            for link in block.body.split("](/concepts/").skip(1) {
                let target = link.split([')', '#', '?']).next().unwrap();
                assert!(
                    destinations.contains(target),
                    "{concept_slug}/{page_slug}/{} links to unlisted page {target}",
                    block.block_key
                );
            }
            assert!(
                app::cms::validate_block_slots(&block.block_key, &block.title, &block.body, &block.slots).is_ok(),
                "slot mismatch on {concept_slug}/{page_slug}/{}",
                block.block_key
            );
        }
    }

    Ok(())
}

#[laravel::test(app = cms_app)]
async fn page_overrides_can_be_set_and_cleared_and_feed_the_search_tags(app: Application) {
    let page = "/concepts/logit/log-odds";
    let editor = "/admin/concepts/logit/log-odds";
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;

    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(json!({
            "page_title": "Odds on a log scale",
            "page_summary": "Why logistic regression is linear in the log-odds.",
            "publish": true,
            "blocks": []
        }))
        .await
        .assert_redirect_to(editor);

    app.get(page)
        .await
        .assert_inertia()
        .equals("content.log-odds.title", "Odds on a log scale");
    app.get(page)
        .await
        .assert_head()
        .title("Odds on a log scale · gauss.fyi")
        .meta("description", "Why logistic regression is linear in the log-odds.")
        .meta("og:title", "Odds on a log scale · gauss.fyi");

    // A draft that blanks the heading clears it in the preview but not on the live page.
    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(json!({ "page_title": "", "publish": false, "blocks": [] }))
        .await
        .assert_redirect_to(editor);

    app.get(page)
        .await
        .assert_inertia()
        .equals("content.log-odds.title", "Odds on a log scale");
    app.get(format!("{page}?draft=1"))
        .with_cookies_from(&signed_in)
        .await
        .assert_inertia()
        .equals("content.log-odds.title", Value::Null)
        .equals(
            "content.log-odds.summary",
            "Why logistic regression is linear in the log-odds.",
        );

    // Publishing the draft clears the heading live; omitting a field leaves it unchanged.
    app.post(format!("{editor}/publish"))
        .with_cookies_from(&signed_in)
        .json(json!({}))
        .await
        .assert_redirect_to(editor);

    app.get(page)
        .await
        .assert_inertia()
        .equals("content.log-odds.title", Value::Null)
        .equals(
            "content.log-odds.summary",
            "Why logistic regression is linear in the log-odds.",
        );
    app.get(page)
        .await
        .assert_head()
        .title("Log odds: What is a logit? · gauss.fyi");
}

#[laravel::test(app = cms_app)]
async fn duplicate_block_keys_are_rejected_without_saving(app: Application) -> laravel::Result<()> {
    let editor = "/admin/concepts/logit/log-odds";
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let block = json!({ "block_key": "step-1", "label": "One", "title": "Same key", "body": "Text." });

    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(json!({ "publish": false, "blocks": [block.clone(), block] }))
        .await
        .assert_redirect_to(editor)
        .assert_session_present("error");

    let editable = app::cms::load_editable_page("logit", "log-odds").await?.unwrap();
    assert!(!editable.page.has_draft);
    assert!(editable.revisions.is_empty());

    Ok(())
}

#[laravel::test(app = cms_app)]
async fn restoring_a_revision_records_one_restore_entry(app: Application) -> laravel::Result<()> {
    let editor = "/admin/concepts/logit/log-odds";
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;

    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(json!({ "page_title": "First heading", "publish": true, "blocks": [] }))
        .await
        .assert_redirect_to(editor);
    let first = app::cms::load_editable_page("logit", "log-odds")
        .await?
        .unwrap()
        .revisions[0]
        .id;

    app.post(format!("{editor}/revisions/{first}/restore"))
        .with_cookies_from(&signed_in)
        .json(json!({ "publish": false }))
        .await
        .assert_redirect_to(editor);

    let editable = app::cms::load_editable_page("logit", "log-odds").await?.unwrap();
    let actions: Vec<&str> = editable.revisions.iter().map(|rev| rev.action.as_str()).collect();
    assert_eq!(actions, ["restore", "publish"]);

    Ok(())
}

#[laravel::test(app = cms_app)]
async fn a_block_saved_with_an_empty_body_falls_back_to_the_pages_own_text(app: Application) -> laravel::Result<()> {
    let editor = "/admin/concepts/logit/log-odds";
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;

    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(json!({
            "publish": true,
            "blocks": [{ "block_key": "step-1", "label": "Odds", "title": "Kept heading", "body": "" }]
        }))
        .await
        .assert_redirect_to(editor)
        .assert_session_missing("error");

    let editable = app::cms::load_editable_page("logit", "log-odds").await?.unwrap();
    let block = editable
        .blocks
        .iter()
        .find(|block| block.block_key == "step-1")
        .unwrap();
    assert_eq!(block.title, "Kept heading");
    assert_eq!(block.body, "");

    Ok(())
}

#[laravel::test(app = cms_app)]
async fn the_about_page_is_edited_as_a_site_page(app: Application) {
    app.get("/about")
        .await
        .assert_ok()
        .assert_inertia()
        .component("About")
        .equals("page.blocks.0.title", "About gauss.fyi")
        .equals("page.blocks.2.key", "tech-stack")
        .equals("page.blocks.3.key", "ai-statement");

    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;

    app.get("/admin")
        .with_cookies_from(&signed_in)
        .await
        .assert_inertia()
        .has_count("sitePages", 1)
        .equals("sitePages.0.slug", "about");

    app.get("/admin/concepts/site/about")
        .with_cookies_from(&signed_in)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/EditPage")
        .equals("concept", Value::Null)
        .equals("page.slug", "about");

    app.put("/admin/concepts/site/about")
        .with_cookies_from(&signed_in)
        .json(json!({
            "publish": false,
            "blocks": [{
                "block_key": "under-construction",
                "position": 1,
                "label": "Under construction",
                "title": "Still being built",
                "body": "Pages may change."
            }]
        }))
        .await
        .assert_redirect_to("/admin/concepts/site/about");

    app.get("/about?draft=1")
        .with_cookies_from(&signed_in)
        .await
        .assert_inertia()
        .equals("previewingDraft", true)
        .equals("page.blocks.1.title", "Still being built");
    app.get("/about")
        .await
        .assert_inertia()
        .equals("page.blocks.1.title", "Under construction");

    app.post("/admin/concepts/site/about/publish")
        .with_cookies_from(&signed_in)
        .json(json!({ "note": null }))
        .await
        .assert_redirect_to("/admin/concepts/site/about");
    app.get("/about")
        .await
        .assert_inertia()
        .equals("page.blocks.1.title", "Still being built");
}

#[laravel::test(app = cms_app)]
async fn inline_edits_publish_one_paragraph_and_reject_stale_writes(app: Application) -> laravel::Result<()> {
    let url = "/admin/concepts/degrees-of-freedom/free-values/inline";
    let body = json!({"key":"inline-example", "field":"body", "original":"{{n}} values","text":"There are {{n}} observations."});
    app.put(url).json(body.clone()).await.assert_redirect_to("/admin/login");
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    app.put(url)
        .with_cookies_from(&login)
        .json(body.clone())
        .await
        .assert_ok();
    app.put(url)
        .with_cookies_from(&login)
        .json(body)
        .await
        .assert_status(StatusCode::CONFLICT);
    app.put(url)
        .with_cookies_from(&login)
        .json(json!({
            "key":"inline-example","field":"body","previous":"There are {{n}} observations.","text":"There are 10."
        }))
        .await
        .assert_status(StatusCode::UNPROCESSABLE_ENTITY);
    app.put(url).with_cookies_from(&login).json(json!({
        "key":"inline-example","field":"body","previous":"There are {{n}} observations.","text":"We have {{n}} observations."
    })).await.assert_ok();
    app.get("/concepts/degrees-of-freedom/free-values")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("isEditor", false)
        .equals(
            "content.free-values.blocks.inline-example.body",
            "We have {{n}} observations.",
        );
    let page = app::cms::load_editable_page("degrees-of-freedom", "free-values")
        .await?
        .unwrap();
    assert_eq!(page.revisions.len(), 2);
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn inline_publication_preserves_other_drafts(app: Application) {
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let page = "/admin/concepts/normal-distributions-in-nature/genetics";
    app.put(page)
        .with_cookies_from(&login)
        .json(json!({
            "page_title":"Draft page title",
            "blocks":[{"block_key":"step-2","label":"Draft","title":"Pending","body":"Do not publish"}]
        }))
        .await
        .assert_redirect();
    let url = format!("{page}/inline");
    app.put(&url)
        .with_cookies_from(&login)
        .json(json!({
            "key":"step-1","field":"title","previous":"How much of our height is genetic?","text":"Revised heading"
        }))
        .await
        .assert_ok();
    app.put(&url)
        .with_cookies_from(&login)
        .json(json!({
            "key":"step-2","field":"label","previous":"Gene variants and alleles","text":"Another label"
        }))
        .await
        .assert_status(StatusCode::CONFLICT);
    app.get("/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_inertia()
        .equals("content.genetics.blocks.step-1.title", "Revised heading")
        .equals("content.genetics.blocks.step-2.label", "Gene variants and alleles")
        .equals("content.genetics.has_draft", true);
    app.get("/concepts/normal-distributions-in-nature/genetics?draft=1")
        .with_cookies_from(&login)
        .await
        .assert_inertia()
        .equals("content.genetics.title", "Draft page title")
        .equals("content.genetics.blocks.step-2.body", "Do not publish");
}

#[laravel::test(app = cms_app)]
async fn code_backed_blocks_keep_live_values_and_share_edits_with_the_popup(app: Application) -> laravel::Result<()> {
    let signed_in = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let editor = "/admin/concepts/degrees-of-freedom/free-values";
    let url = "/concepts/degrees-of-freedom/free-values";
    let key = "inline-heading-deviation-of-point";
    let path = format!("content.free-values.blocks.{key}.body");
    let before = app::cms::load_editable_page("degrees-of-freedom", "free-values")
        .await?
        .unwrap();
    let block = before.blocks.iter().find(|b| b.block_key == key).unwrap();
    assert_eq!(block.slots, ["value1"]);
    let payload = |body: &str| json!({"blocks":[{"block_key":key, "label":"Text","title":"Text","body":body}]});
    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(payload("A fixed 5."))
        .await
        .assert_session_has("error", format!("Keep the text and all live values in `{key}`."));
    app.put(editor)
        .with_cookies_from(&signed_in)
        .json(payload("Mean {{value1}}."))
        .await
        .assert_session_missing("error");
    app.get(url).await.assert_inertia().equals(&path, &block.body);
    app.get(format!("{url}?draft=1"))
        .with_cookies_from(&signed_in)
        .await
        .assert_inertia()
        .equals(&path, "Mean {{value1}}.");
    app.post(format!("{editor}/publish"))
        .with_cookies_from(&signed_in)
        .json(json!({}))
        .await
        .assert_redirect();
    app.get(url).await.assert_inertia().equals(&path, "Mean {{value1}}.");
    app.put(format!("{editor}/inline"))
        .with_cookies_from(&signed_in)
        .json(json!({
            "key":key,"field":"body","previous":"Mean {{value1}}.","text":"Our mean is {{value1}}."
        }))
        .await
        .assert_ok();
    let after = app::cms::load_editable_page("degrees-of-freedom", "free-values")
        .await?
        .unwrap();
    assert_eq!(before.blocks.len(), after.blocks.len());
    assert_eq!(
        after
            .blocks
            .iter()
            .filter(|b| b.id.is_some() && b.block_key.starts_with("inline-"))
            .count(),
        1
    );
    assert_eq!(
        after.blocks.iter().find(|b| b.block_key == key).unwrap().body,
        "Our mean is {{value1}}."
    );
    assert_eq!(after.revisions[0].snapshot.blocks.len(), before.blocks.len());
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn the_step_pencil_and_page_editor_edit_one_document(app: Application) -> laravel::Result<()> {
    let page = "/admin/concepts/degrees-of-freedom/free-values";
    let url = format!("{page}/steps/step-1");
    app.get(&url).await.assert_redirect_to("/admin/login");
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let original: Value = app.get(&url).with_cookies_from(&login).await.assert_ok().json();
    let mut step = original.clone();
    step["label"] = json!("A different label");
    step["title"] = json!("A different heading");
    let text = "New opening.\n\nAnother paragraph.\n\n{{solveForMean}}\n\n### Rearranged\n\n{{missingNumber}}\n\n{{solveForThird}}\n\n{{solveForSecond}}";
    step["body"] = json!(text);
    let request = json!({"previous":original,"step":step});
    app.put(&url)
        .with_cookies_from(&login)
        .json(request.clone())
        .await
        .assert_ok();
    app.put(&url)
        .with_cookies_from(&login)
        .json(request)
        .await
        .assert_status(StatusCode::CONFLICT);
    let editor = app::cms::load_editable_page("degrees-of-freedom", "free-values")
        .await?
        .unwrap();
    assert_eq!(editor.blocks[0].body, text);
    assert_eq!(editor.blocks[0].label, "A different label");
    assert_eq!(editor.revisions.len(), 1);
    assert_eq!(editor.revisions[0].snapshot.blocks[0].body, text);
    assert!(
        !editor
            .blocks
            .iter()
            .any(|b| b.block_key == "inline-freedom-suppose-we-have-three-numbers")
    );
    app.get("/concepts/degrees-of-freedom/free-values")
        .await
        .assert_inertia()
        .equals("content.free-values.blocks.step-1.body", text);
    let revised = format!("{text}\n\nA final paragraph.");
    step["body"] = json!(revised);
    app.put(page)
        .with_cookies_from(&login)
        .json(json!({"publish":true,"blocks":[step]}))
        .await
        .assert_session_missing("error");
    let reopened: Value = app.get(&url).with_cookies_from(&login).await.assert_ok().json();
    assert_eq!(reopened["body"], revised);
    assert_eq!(reopened["id"], original["id"]);
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn why_t_draft_keeps_each_simulation_in_its_editable_step(app: Application) {
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    for (step, slots) in [
        (
            1,
            json!(["cat", "mean", "mean", "mean", "mean", "sd", "sampleSize", "scores"]),
        ),
        (2, json!(["seEstimate", "rates"])),
        (3, json!(["products", "cutoffs"])),
    ] {
        let block: Value = app
            .get(format!("/admin/concepts/why-t-draft/sampling-error/steps/step-{step}"))
            .with_cookies_from(&login)
            .await
            .assert_ok()
            .json();
        assert_eq!(block["slots"], slots);
        let body = block["body"].as_str().unwrap();
        if step == 1 {
            assert_eq!(block["title"], "Sampling uncertainty and the null hypothesis");
            assert!(body.contains("random samples of {{sampleSize}} cats"));
            assert!(body.contains("same estimated standard error"));
            assert!(body.contains("we usually don’t know the population standard deviation"));
            assert!(!body.contains("calculate two test statistics"));
            assert!(!body.contains("10,000"));
            for path in [
                "/concepts/sampling-distribution/sample-means",
                "/concepts/confidence-intervals",
                "/concepts/p-values",
                "/concepts/t-distribution",
                "https://www.birmingham.ac.uk/news-archive/2013/the-secret-life-of-the-cat",
            ] {
                assert!(body.contains(&format!("]({path})")));
            }
            assert!(!body.contains("[["));
            assert!(!body.contains("Type I error"));
        }
        if step == 2 {
            assert_eq!(block["label"], "Quantifying the problem");
            assert!(body.contains("{{rates}}\n\n### The test statistic has its own sampling distribution"));
            assert!(body.ends_with("On the next page, we explain *how* the t-distribution is derived."));
            assert!(body.contains("](/concepts/degrees-of-freedom/free-values)"));
            assert!(body.contains(r"$s^2$ an unbiased estimate of $\sigma^2$"));
            assert!(body.contains("both the sample mean and the estimated standard error will vary"));
            assert!(!body.contains("Consequently, we observe **extreme test statistics**"));
            assert!(body.contains("\n\nThe practical consequence"));
            assert!(!body.contains("### Estimating the standard error"));
            assert!(body.contains("expected rejection rates"));
        }
        if step == 3 {
            assert_eq!(block["label"], "What the t-distribution does");
            let (intro, result) = body.split_once("{{cutoffs}}").unwrap();
            assert!(intro.contains(r"\frac{t}{z}&=\frac{3}{1.5}"));
            assert!(intro.contains(r"\frac{0.3}{0.1}\div\frac{0.3}{0.2}"));
            assert_eq!(intro.matches(r"\cancel{0.3}").count(), 2);
            assert!(intro.contains(r"\frac{0.2}{0.1}=2"));
            assert!(intro.contains(r"\frac{t}{z}&=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}"));
            assert_eq!(intro.matches(r"\cancel{\bar{x}-\mu_0}").count(), 2);
            let (_, after_ratio) = intro
                .split_once(r"\frac{\sigma/\sqrt{n}}{s/\sqrt{n}}=\frac{\sigma}{s}")
                .unwrap();
            let (derivation, _) = after_ratio
                .split_once("If we underestimate the population variance")
                .unwrap();
            assert!(derivation.contains(r"t = z \times \frac{\sigma}{s}"));
            assert!(intro.contains(r"\sigma = 0.2\sqrt{n}"));
            assert!(intro.contains(r"z = \frac{\bar{x} - 2}{0.2}"));
            assert!(!intro.contains("a weighted mixture of normal distributions"));
            let (samples, choice) = intro.split_once("{{products}}").unwrap();
            assert!(samples.contains("### Simulating the t-distribution"));
            assert!(choice.contains("### Comparing simulated and exact t critical values"));
            assert!(intro.contains(r"multiply each $z$ by its corresponding $\sigma/s$"));
            assert!(intro.contains(r"|t|=\left|z\times\frac{\sigma}{s}\right|"));
            assert!(result.contains("**95th percentile** of $|t|$"));
            assert!(!body.contains("The average multiplier"));
            assert!(!body.contains("rough approximation"));
            assert!(!result.contains("grid cutoff"));
            assert!(!body.contains("{{simulation}}"));
            assert!(!result.contains("sample just beyond the simulated cutoff"));
            assert!(result.contains("With larger samples"));
            assert!(result.contains("two-sided test at the 5% level"));
            assert!(!body.contains("10,000 samples"));
            assert!(!body.contains("cats"));
            assert!(body.contains(":::details Calculating the critical values without simulation"));
            assert!(body.contains(r"\frac{\sigma}{s}=\sqrt{\frac{\nu}{Q}}"));
            assert!(!body.contains("1.96"));
            assert!(!body.contains("p=0.10"));
            assert_eq!(
                block["title"],
                "How the t-distribution accounts for uncertainty in the estimated standard error"
            );
        }
        if step == 2 {
            assert!(body.contains("from a normal population"));
        }
        assert!(!body.contains("follow a normal distribution"));
        assert!(!body.contains("whisker"));
        assert!(!body.contains("drug"));
        assert!(!body.contains("173"));
        assert!(!body.contains("mean score"));
    }
}

#[laravel::test(app = cms_app)]
async fn village_draft_only_offers_the_three_cat_steps(_app: Application) -> laravel::Result<()> {
    let editor = app::cms::load_editable_page("why-t-draft", "sampling-error")
        .await?
        .unwrap();
    let keys: Vec<_> = editor.blocks.iter().map(|b| b.block_key.as_str()).collect();
    assert_eq!(keys, ["step-1", "step-2", "step-3"]);
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn school_trial_prose_and_simulation_share_one_step(app: Application) -> laravel::Result<()> {
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let step: Value = app
        .get("/admin/concepts/why-t/sampling-error/steps/clinical-trial")
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    let body = step["body"].as_str().unwrap();
    assert!(body.starts_with("Imagine a randomized experiment"));
    assert_eq!(body.matches("Imagine a randomized experiment").count(), 1);
    assert!(body.contains("We assign {{studentsPerGroup}} students"));
    assert!(body.contains("{{trialResults}}\n\nThe above exercise shows us"));
    assert!(body.ends_with("On the next page, we'll look at why."));
    assert!(!body.contains("wider intervals"));
    assert_eq!(body.matches("The true standard deviation is 5.").count(), 1);
    assert!(!body.contains("Try changing the score SD"));
    assert!(body.contains("{{trialControls}}\n\nEach line represents one experiment."));
    assert!(body.contains("treatment and control groups.\n\n{{trialResults}}"));
    assert_eq!(
        step["slots"],
        json!(["studentsPerGroup", "trialControls", "trialResults", "degreesOfFreedom"])
    );
    let editor = app::cms::load_editable_page("why-t", "sampling-error").await?.unwrap();
    assert_eq!(editor.blocks[0].body, body);
    assert!(
        editor.blocks[5]
            .body
            .contains("Why did the tests disagree in our experiment?")
    );
    assert!(!editor.blocks.iter().any(|b| b.block_key == "inline-trial-significance"));
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn both_editors_accept_repeated_live_values_and_require_each_one(app: Application) -> laravel::Result<()> {
    let page = "/admin/concepts/sampling-distribution/sample-means";
    let inline = format!("{page}/inline");
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let key = "inline-cat-sampling-error";
    let repeated = "From {{value1}} to {{value2}}. Again, {{value1}} to {{value2}}.";
    let once = "From {{value1}} to {{value2}}.";
    app.put(&inline)
        .with_cookies_from(&login)
        .json(json!({"key":key, "field":"body", "previous":null, "text":repeated}))
        .await
        .assert_ok();
    let editor = app::cms::load_editable_page("sampling-distribution", "sample-means")
        .await?
        .unwrap();
    let block = editor.blocks.iter().find(|b| b.block_key == key).unwrap();
    assert_eq!(block.body, repeated);
    assert_eq!(block.slots, ["value1", "value2"]);
    for invalid in ["{{value1}} and {{value1}}", "{{value1}} to {{value2}} and {{value3}}"] {
        app.put(&inline)
            .with_cookies_from(&login)
            .json(json!({"key":key,"field":"body","previous":repeated,"text":invalid}))
            .await
            .assert_status(StatusCode::UNPROCESSABLE_ENTITY);
    }
    app.put(&inline)
        .with_cookies_from(&login)
        .json(json!({"key":key,"field":"body","previous":repeated,"text":once}))
        .await
        .assert_ok();
    app.put(page)
        .with_cookies_from(&login)
        .json(json!({"publish":true,"blocks":[
            {"block_key":key,"label":"Text","title":"Text","body":repeated}
        ]}))
        .await
        .assert_session_missing("error");
    app.get("/concepts/sampling-distribution/sample-means")
        .await
        .assert_inertia()
        .equals(&format!("content.sample-means.blocks.{key}.body"), repeated);
    Ok(())
}

#[laravel::test(app = cms_app)]
async fn pearson_step_accepts_edits_with_only_the_plot_and_calculation(app: Application) {
    let url = "/admin/concepts/correlation/pearson/steps/step-2";
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let original: Value = app.get(url).with_cookies_from(&login).await.assert_ok().json();
    let mut step = original.clone();
    let text = "Draw a line.\n\n{{plot}}\n\n### How Pearson’s $r$ is calculated\n\nDivide by $n$.\n\n{{calculation}}";
    step["body"] = json!(text);
    app.put(url)
        .with_cookies_from(&login)
        .json(json!({"previous": original, "step": step}))
        .await
        .assert_ok();
    let saved: Value = app.get(url).with_cookies_from(&login).await.assert_ok().json();
    assert_eq!(saved["body"], text);
}

#[laravel::test(app = cms_app)]
async fn publishing_one_step_protects_widgets_and_drafts(app: Application) {
    let page = "/admin/concepts/degrees-of-freedom/free-values";
    let url = format!("{page}/steps/step-2");
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let original: Value = app.get(&url).with_cookies_from(&login).await.assert_ok().json();
    assert_eq!(original["label"], "Estimation & DF");
    let duplicated = format!("{}\n\n{{{{regressionEquation}}}}", original["body"].as_str().unwrap());
    app.put(format!("{page}/inline"))
        .with_cookies_from(&login)
        .json(json!({"key":"step-2", "field":"body","previous":original["body"],"text":duplicated}))
        .await
        .assert_status(StatusCode::UNPROCESSABLE_ENTITY);
    let mut step = original.clone();
    step["body"] = json!("Missing the equation.");
    app.put(&url)
        .with_cookies_from(&login)
        .json(json!({"previous":original,"step":step}))
        .await
        .assert_status(StatusCode::UNPROCESSABLE_ENTITY);
    app.put(page)
        .with_cookies_from(&login)
        .json(json!({"blocks":[step]}))
        .await
        .assert_session_has(
            "error",
            "Keep the standalone placeholders in `step-2` on their own lines.",
        );

    let first = format!("{page}/steps/step-1");
    let other: Value = app.get(&first).with_cookies_from(&login).await.assert_ok().json();
    let mut draft = other.clone();
    draft["title"] = json!("Pending heading");
    app.put(page)
        .with_cookies_from(&login)
        .json(json!({"page_title":"Pending title","blocks":[draft]}))
        .await
        .assert_session_missing("error");
    app.put(&first)
        .with_cookies_from(&login)
        .json(json!({"previous":other,"step":draft}))
        .await
        .assert_status(StatusCode::CONFLICT);
    let mut valid = original.clone();
    valid["title"] = json!("New heading");
    app.put(&url)
        .with_cookies_from(&login)
        .json(json!({"previous":original,"step":valid}))
        .await
        .assert_ok();
    app.get("/concepts/degrees-of-freedom/free-values")
        .await
        .assert_inertia()
        .equals("content.free-values.blocks.step-2.title", "New heading")
        .equals(
            "content.free-values.blocks.step-1.title",
            "The concept behind degrees of freedom",
        )
        .equals("content.free-values.has_draft", true);
    app.get("/concepts/degrees-of-freedom/free-values?draft=1")
        .with_cookies_from(&login)
        .await
        .assert_inertia()
        .equals("content.free-values.title", "Pending title")
        .equals("content.free-values.blocks.step-1.title", "Pending heading");
}

#[laravel::test(app = cms_app)]
async fn confidence_intervals_opens_with_an_editable_population_and_sampling_distribution(app: Application) {
    app.get("/concepts/confidence-intervals")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/ConfidenceIntervals")
        .equals("content.mean.blocks.step-1.label", "Sampling distribution")
        .equals("content.mean.blocks.step-2.label", "Simulating intervals")
        .equals("content.mean.blocks.step-3.label", "Constructing intervals");

    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let step: Value = app
        .get("/admin/concepts/confidence-intervals/mean/steps/step-1")
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    let body = step["body"].as_str().unwrap();
    assert!(body.contains("/concepts/sampling-distribution/sample-means"));
    assert!(body.contains(
        "[The Secret Life of the Cat](https://www.birmingham.ac.uk/news-archive/2013/the-secret-life-of-the-cat)"
    ));
    assert!(body.contains("[next page](/concepts/confidence-intervals#interval-properties)"));
    assert!(body.contains("[normal distribution](/concepts/normal-distribution)"));
    assert!(body.contains("[standard error](/concepts/sampling-distribution/sample-means#standard-error)"));
    assert!(!body.contains("{{normalCoverage}}"));
    assert!(body.contains("between {{lower95}} and {{upper95}}."));
    assert_eq!(
        app::cms::extract_slots(body),
        [
            "drawCount",
            "sampleSize",
            "population",
            "samples",
            "drawCount",
            "tail95",
            "tail95",
            "lower95",
            "upper95",
            "width",
            "quarterWidth",
            "sd",
        ]
    );

    let properties: Value = app
        .get("/admin/concepts/confidence-intervals/mean/steps/step-2")
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    let body = properties["body"].as_str().unwrap();
    assert_eq!(app::cms::extract_slots(body), ["normalCoverage"]);
    assert!(body.contains("[normally distributed population](/concepts/normal-distribution)"));
    assert!(body.contains("/concepts/central-limit-theorem#population-shape"));
    assert!(body.contains("10,000 independent samples of size $n$"));
    assert!(body.contains("[next page](/concepts/confidence-intervals#constructing-intervals)"));

    let intervals: Value = app
        .get("/admin/concepts/confidence-intervals/mean/steps/step-3")
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    let body = intervals["body"].as_str().unwrap();
    assert!(!body.contains("[["));
    assert!(body.contains(":::details Why do we divide the SD"));
    assert!(body.contains(":::details What if some observations"));
    assert!(body.contains("the actual coverage depends on the population"));
    assert!(body.contains("[Student’s $t$-distribution](/concepts/t-distribution) with $n-1$ degrees of freedom"));
    assert!(body.contains("[degrees of freedom](/concepts/degrees-of-freedom/free-values)"));
    assert!(body.contains("[last page](/concepts/confidence-intervals#interval-properties)"));
    assert!(!body.contains("$z^*$"));
    assert!(!body.contains("standard normal curve"));
    assert!(body.contains("the critical value $t^*$ for a {{level}}% confidence interval is **{{criticalValue}}**"));
    assert!(body.contains("confidence intervals at different confidence levels using the $t$-distribution"));
    assert_eq!(
        app::cms::extract_slots(body),
        [
            "sampleSize",
            "sample",
            "statistics",
            "standardError",
            "studentReference",
            "df",
            "withinTwo",
            "df",
            "level",
            "criticalValue",
            "criticalValue",
            "sampleMean",
            "estimatedCurve",
            "confidenceLevel",
            "calculation",
            "level",
            "lowerBound",
            "upperBound",
            "level",
            "lowerBound",
            "upperBound",
            "level",
        ]
    );
}

#[laravel::test(app = cms_app)]
async fn p_values_separates_the_question_simulation_and_calculation(app: Application) {
    app.get("/concepts/p-values")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/PValues")
        .equals("content.null-hypothesis.blocks.step-1.label", "Hypothesis testing")
        .equals("content.null-hypothesis.blocks.step-2.label", "Sampling distribution")
        .equals("content.null-hypothesis.blocks.step-3.label", "Calculating p-values")
        .missing("content.null-hypothesis.blocks.step-4");
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    for (step, slots) in [
        ("step-1", ["population", "sample", "populationMean", "sampleMean"]),
        ("step-2", ["sample", "sampleSize", "distribution", "count"]),
        ("step-3", ["sample", "hypothesis", "calculation", "tails"]),
    ] {
        let url = format!("/admin/concepts/p-values/null-hypothesis/steps/{step}");
        let data: Value = app.get(url).with_cookies_from(&login).await.assert_ok().json();
        let body = data["body"].as_str().unwrap();
        if step == "step-1" {
            assert!(body.contains("researchers fitted 50 cats"));
            let (_, test) = body.split_once("### Null hypothesis significance testing").unwrap();
            let (hypotheses, question) = test.split_once("{{sample}}").unwrap();
            assert!(hypotheses.contains("{{population}}"));
            assert!(hypotheses.contains("at least as extreme as ours if the null hypothesis is true"));
            assert!(hypotheses.contains("H_0") && hypotheses.contains("H_a"));
            assert!(question.contains("How unusual is our sample mean"));
            assert!(!body.contains("{{distribution}}") && !body.contains("{{count}}"));
        } else if step == "step-2" {
            assert!(!body.contains("{{samplingDistribution}}"));
            assert_eq!(body.matches("{{distribution}}").count(), 1);
            let (setup, results) = body.split_once("{{distribution}}").unwrap();
            assert!(setup.contains("{{sampleMean}}") && setup.contains("10,000 samples of size {{sampleSize}}"));
            let (counts, comparison) = results.split_once("{{count}}").unwrap();
            assert!(counts.contains("{{extremeCount}}") && counts.contains("{{percentage}}"));
            assert!(comparison.contains("To better understand the logic"));
            assert!(comparison.contains("/concepts/sampling-distribution/sample-means#many-samples"));
            assert!(setup.contains("{{criterion}}?"));
            assert!(counts.contains("{{comparison}}") && counts.contains("{{sided}} p-value"));
            assert!(comparison.contains("one-sided test"));
        } else {
            let (setup, calculation) = body.split_once("{{alpha}}").unwrap();
            assert!(setup.contains("{{hypothesis}}"));
            let (before_plot, _) = calculation.split_once("{{tails}}").unwrap();
            let (_, explanation) = before_plot.split_once("{{calculation}}").unwrap();
            assert!(explanation.contains("logistic regression"));
            assert!(explanation.contains("approaches the standard normal distribution"));
            assert!(calculation.ends_with("{{decision}}"));
        }
        assert!(!body.contains("[["));
        for slot in slots {
            assert!(body.contains(&format!("{{{{{slot}}}}}")));
        }
    }
}

#[laravel::test(app = cms_app)]
async fn normal_approximation_pages_link_to_the_central_limit_theorem(app: Application) {
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    for (path, steps) in [
        (
            "sampling-distribution/sample-means",
            &["step-3", "step-normal-approximation", "step-quantifying-uncertainty"][..],
        ),
        ("normal-distribution/bell-curve", &["step-1"]),
        ("confidence-intervals/mean", &["step-1", "step-2"]),
        (
            "sampling-distributions/averages",
            &["step-4", "step-6", "step-7", "step-9", "step-11", "step-12"],
        ),
    ] {
        for step in steps {
            let block: Value = app
                .get(format!("/admin/concepts/{path}/steps/{step}"))
                .with_cookies_from(&login)
                .await
                .assert_ok()
                .json();
            let body = block["body"].as_str().unwrap();
            assert_eq!(
                body.matches("](/concepts/central-limit-theorem)").count(),
                1,
                "{path}/{step}"
            );
        }
    }
}

#[laravel::test(app = cms_app)]
async fn central_limit_inline_edit_preserves_the_sampling_steps(app: Application) {
    let login = app.post("/admin/login").form([("token", TEST_TOKEN)]).await;
    let path = "central-limit-theorem/sample-means";
    let (slug, page) = path.split_once('/').unwrap();
    app.get(format!("/concepts/{slug}"))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/CentralLimit")
        .equals(
            &format!("content.{page}.blocks.step-1.title"),
            "What is the Central Limit Theorem?",
        );
    let comparison: Value = app
        .get(format!("/admin/concepts/{path}/steps/step-2"))
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    assert_eq!(
        comparison["slots"],
        json!(["normal", "skewed", "bimodal", "commute", "rare", "village"])
    );
    let comparison_body = comparison["body"].as_str().unwrap();
    assert!(comparison_body.contains("### A binomial process"));
    assert!(comparison_body.contains("0.005%"));
    assert!(comparison_body.contains("### What happens when we also estimate the standard error?"));
    assert!(comparison_body.contains("the same sample means from a heavily right-skewed population"));
    assert!(!comparison_body.contains("the same samples to construct 95% confidence intervals"));
    assert!(!comparison_body.split("{{rare}}").next().unwrap().contains(":::details"));

    let variance: Value = app
        .get(format!("/admin/concepts/{path}/steps/step-5"))
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    assert_eq!(variance["slots"], json!(["variance"]));
    let variance_body = variance["body"].as_str().unwrap();
    assert!(variance_body.contains(r"\operatorname{Var}(\bar X)"));
    assert_eq!(app::cms::extract_slots(variance_body), ["variance"]);
    assert!(!variance_body.contains("{{cauchy}}"));
    assert!(!variance_body.contains("Cauchy"));

    let scales: Value = app
        .get(format!("/admin/concepts/{path}/steps/step-4"))
        .with_cookies_from(&login)
        .await
        .assert_ok()
        .json();
    assert_eq!(scales["slots"], json!(["raw"]));
    let scales_body = scales["body"].as_str().unwrap();
    assert!(scales_body.starts_with("With large enough samples,"));
    assert!(scales_body.contains("1,000,000 independent sample means"));
    assert!(scales_body.contains(r"\operatorname{SD}(Z)=\frac{\operatorname{SD}(\bar X)}{\sigma/\sqrt n}"));
    assert!(scales_body.contains("requires positive, finite variance."));
    assert!(scales_body.contains("The bottom graph shows the same sample means"));
    assert!(scales_body.contains(r"\mathrm{SE}=\sqrt{\frac{\sigma^2}{n}}"));

    assert!(scales_body.contains("### Variance collapses as sample sizes increase toward infinity"));
    assert!(!scales_body.contains("{{score}}"));
    let mut revised = scales.clone();
    let edited = format!("{scales_body}\n\nAn edit after the animation.");
    revised["body"] = json!(edited);
    app.put(format!("/admin/concepts/{path}/steps/step-4"))
        .with_cookies_from(&login)
        .json(json!({"previous": scales, "step": revised}))
        .await
        .assert_ok();
    app.get(format!("/concepts/{slug}"))
        .await
        .assert_inertia()
        .equals(&format!("content.{page}.blocks.step-4.body"), edited);

    let url = format!("/admin/concepts/{path}/steps/step-1");
    let original: Value = app.get(&url).with_cookies_from(&login).await.assert_ok().json();
    let mut step = original.clone();
    let body = original["body"].as_str().unwrap();
    assert!(body.contains("Click the button below to show the [standard normal curve]"));
    assert!(body.contains("{{compare}}\n\nIf the standard normal curve"));
    let widgets = [
        "population",
        "samples",
        "means",
        "standardError",
        "standardize",
        "plot",
        "compare",
    ];
    assert_eq!(original["slots"], json!(widgets));
    let (_, rest) = body.split_once("\n\n").unwrap();
    let replacement = format!("New introduction\n\n{rest}");
    step["body"] = json!(replacement);
    app.put(&url)
        .with_cookies_from(&login)
        .json(json!({"previous": original, "step": step}))
        .await
        .assert_ok();
    app.get(format!("/concepts/{slug}"))
        .await
        .assert_inertia()
        .equals(&format!("content.{page}.blocks.step-1.body"), replacement);
}

#[laravel::test(app = cms_app)]
async fn cat_sampling_keeps_single_and_repeated_draws_in_separate_editable_steps(
    app: Application,
) -> laravel::Result<()> {
    app.get("/concepts/sampling-distribution/sample-means")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/CatSampling")
        .equals("content.sample-means.blocks.step-1.label", "Identify population")
        .equals(
            "content.sample-means.blocks.step-1.title",
            "How far do the cats in our village travel each day, on average?",
        );
    for (key, slots) in [
        ("step-1", vec!["cat", "population"]),
        ("step-2", vec!["samples"]),
        ("step-many-samples", vec!["samples"]),
        ("step-3", vec!["shape"]),
        (
            "step-normal-approximation",
            vec![
                "shape",
                "sampleSizes",
                "standardDeviations",
                "populationShapes",
                "smallSamples",
            ],
        ),
        (
            "step-standard-error",
            vec![
                "samples",
                "population",
                "populationSD",
                "catsPerSample",
                "seCalculation",
                "drawCount",
                "simulatedSD",
                "difference",
                "fourfold",
            ],
        ),
        (
            "step-quantifying-uncertainty",
            vec![
                "ranges",
                "coverage",
                "samples",
                "statistics",
                "standardError",
                "estimatedCurve",
                "proportions",
            ],
        ),
    ] {
        let block = app::cms::editable_step("sampling-distribution", "sample-means", key).await?;
        if key == "step-standard-error" {
            assert_eq!(block.body.matches("{{difference}}").count(), 1);
            assert!(block.body.contains("simulated sample means"));
            assert!(!block.body.contains("{{standardDeviations}}"));
            assert!(!block.body.contains("{{coverage}}"));
            assert!(block.body.contains(":::details Why do we divide"));
        }
        if key == "step-quantifying-uncertainty" {
            assert!(
                block
                    .body
                    .contains("### How close is the normal approximation in our simulation?")
            );
            assert!(block.body.contains("{{coverage}}"));
            assert_eq!(block.body.matches("### Step ").count(), 5);
            assert!(block.body.contains("area under the fitted normal curve"));
            assert!(block.body.trim_end().ends_with("{{proportions}}"));
            assert_eq!(block.body.matches("See why here.").count(), 1);
            assert!(
                block
                    .body
                    .contains("The standard error determines the width of this curve.")
            );
            let (_, after_stats) = block.body.split_once("{{statistics}}").unwrap();
            let (aside, _) = after_stats.split_once("### Step 3").unwrap();
            assert!(aside.contains("by $n-1$ before taking the square root"));
            assert!(aside.contains("[See why here.](/concepts/degrees-of-freedom/free-values#variance-bias)"));
        }
        if key == "step-2" {
            assert_eq!(block.title, "Drawing a sample of cats");
            assert!(block.body.contains("take a random sample of cats"));
            assert!(!block.body.contains("sampling distribution"));
        }
        if key == "step-many-samples" {
            assert!(block.body.contains("sampling distribution of the mean"));
        }
        if key == "step-3" {
            assert!(block.body.contains("10 million random samples"));
            assert!(!block.body.contains("normal curve"));
        }
        if key == "step-normal-approximation" {
            assert!(
                block
                    .body
                    .contains("### Larger sample sizes have smaller standard deviations\n\n{{standardDeviations}}")
            );
            assert!(!block.body.contains("few sample draws from a population"));
            assert!(!block.body.contains("Smaller samples sizes"));
            assert!(block.body.contains("samples of size 10, the mean and mode"));
            assert!(
                block
                    .body
                    .split_once("### Quirks of measurement scales")
                    .unwrap()
                    .1
                    .contains("{{smallSamples}}")
            );
            assert!(block.body.contains("We keep the x-axes fixed across all sample sizes."));
            assert!(block.body.contains("normal curve"));
        }
        if key == "step-1" {
            assert!(
                block
                    .body
                    .contains("{{population}}\n\nThe above is our **population** of cats.")
            );
            assert!(!block.body.contains("pick five cats"));
        }
        assert_eq!(block.slots.0, slots);
        assert_eq!(block.slots.0, app::cms::extract_slots(&block.body));
    }
    Ok(())
}

#[laravel::test(app = production_app)]
async fn production_comparisons_are_local_even_for_signed_in_editors(app: Application) {
    let http = laravel::http::client::fake();
    app.get("/admin/concepts/confidence-intervals/mean/production-copy")
        .with_session(json!({"cms_authenticated":true}))
        .await
        .assert_not_found();
    http.assert_sent_count(0);
}
