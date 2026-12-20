use laravel::testing::prelude::*;
use laravel::url;

const GENETICS: &str = "/concepts/normal-distributions-in-nature/genetics";

#[laravel::test]
async fn correlation_shares_the_cat_marker_artwork(app: Application) {
    let image = url::to("/og/correlation/pearson.png?v=37108613");
    app.get("/concepts/correlation")
        .await
        .assert_head()
        .meta("og:image", &image)
        .meta("twitter:image", &image);
}

#[laravel::test]
async fn p_values_shares_the_two_tails_artwork(app: Application) {
    let image = url::to("/og/p-values/null-hypothesis.png?v=b2d117cb");
    app.get("/concepts/p-values")
        .await
        .assert_head()
        .meta("og:description", "Learn how to calculate and interpret a p-value.")
        .meta("og:image", &image)
        .meta("twitter:image", &image);
}

#[laravel::test]
async fn confidence_intervals_shares_the_updated_summary_and_artwork(app: Application) {
    let image = url::to("/og/confidence-intervals/mean.png?v=b17a3ac1");
    app.get("/concepts/confidence-intervals")
        .await
        .assert_head()
        .meta(
            "og:description",
            "Learn how the sampling distribution is used to construct confidence intervals.",
        )
        .meta("og:image", &image)
        .meta("twitter:image", &image);
}

#[laravel::test]
async fn a_simulation_page_has_search_and_sharing_tags(app: Application) {
    app.get(GENETICS)
        .await
        .assert_head()
        .title("Genetics: Why do normal distributions show up in nature? · gauss.fyi")
        .link("canonical", &url::to(GENETICS))
        .meta(
            "og:image",
            &url::to("/og/normal-distributions-in-nature/genetics.png?v=18163452"),
        )
        .meta("twitter:card", "summary_large_image")
        .meta("og:url", &url::to(GENETICS))
        .meta("og:locale", "en_US")
        .schema("LearningResource")
        .schema("BreadcrumbList")
        .missing("robots");
}

#[laravel::test]
async fn a_bare_concept_url_points_at_its_first_simulation(app: Application) {
    app.get("/concepts/normal-distributions-in-nature")
        .await
        .assert_head()
        .link("canonical", &url::to(GENETICS));
}

#[laravel::test]
async fn every_listed_lesson_has_a_unique_canonical_path_in_the_sitemap(app: Application) -> laravel::Result<()> {
    let sitemap = app.get("/sitemap.xml").await;
    sitemap
        .assert_ok()
        .assert_header("content-type", "application/xml; charset=utf-8");
    let mut paths = std::collections::HashSet::new();
    for concept in app::features::visible_concepts().await? {
        for simulation in concept.simulations.iter() {
            let path = app::routes::lesson_urls::path(&concept.slug, simulation);
            assert!(paths.insert(path.clone()), "duplicate lesson URL {path}");
            let canonical = url::to(&path);
            sitemap.assert_see(&format!("<loc>{canonical}</loc>"));
            let page = app.get(&path).await;
            page.assert_ok()
                .assert_inertia()
                .equals("concept.slug", &concept.slug)
                .equals("simulation", simulation);
            page.assert_head()
                .link("canonical", &canonical)
                .meta("og:url", &canonical);
        }
    }
    Ok(())
}

#[laravel::test]
async fn robots_keeps_crawlers_out_outside_production(app: Application) {
    app.get("/robots.txt").await.assert_ok().assert_see("Disallow: /");
}

#[laravel::test]
async fn sharing_card_pages_exist_only_locally(app: Application) {
    app.get("/og-cards").await.assert_not_found();
    app.get("/og-cards/normal-distributions-in-nature/genetics")
        .await
        .assert_not_found();
}

#[laravel::test]
async fn the_bayes_rule_simulation_has_search_and_sharing_tags(app: Application) {
    let path = "/concepts/bayes-rule/librarian-or-farmer";

    app.get(path)
        .await
        .assert_head()
        .title("Librarian or farmer: How does Bayes' rule work? · gauss.fyi")
        .link("canonical", &url::to(path))
        .meta("og:image", &url::to("/og/bayes-rule/librarian-or-farmer.png"));

    app.get("/sitemap.xml")
        .await
        .assert_see(&format!("<loc>{}</loc>", url::to(path)));
}

#[laravel::test]
async fn the_marginalization_page_has_search_and_sharing_tags(app: Application) {
    let path = "/concepts/marginalization/treatment-study";

    app.get(path)
        .await
        .assert_head()
        .title("Treatment study: What does it mean to marginalize? · gauss.fyi")
        .link("canonical", &url::to(path))
        .meta("og:image", &url::to("/og/marginalization/treatment-study.png"))
        .schema("LearningResource");
    app.get("/sitemap.xml")
        .await
        .assert_see(&format!("<loc>{}</loc>", url::to(path)));
}

#[laravel::test]
async fn the_interaction_effects_page_has_search_and_sharing_tags(app: Application) {
    let page = "/concepts/interaction-effects/blood-pressure";

    app.get(page)
        .await
        .assert_head()
        .title("Blood pressure: How do interaction effects work in regression? · gauss.fyi")
        .link("canonical", &url::to(page))
        .meta("og:image", &url::to("/og/interaction-effects/blood-pressure.png"))
        .schema("LearningResource");
    app.get("/concepts/interaction-effects")
        .await
        .assert_head()
        .link("canonical", &url::to(page));
    app.get("/sitemap.xml")
        .await
        .assert_see(&format!("<loc>{}</loc>", url::to(page)));
}

#[laravel::test]
async fn the_about_page_has_its_own_title_and_is_in_the_sitemap(app: Application) {
    app.get("/about")
        .await
        .assert_ok()
        .assert_head()
        .title("About · gauss.fyi")
        .link("canonical", &url::to("/about"));

    app.get("/sitemap.xml")
        .await
        .assert_see(&format!("<loc>{}</loc>", url::to("/about")));
}

#[laravel::test]
async fn the_logit_page_has_search_and_sharing_tags(app: Application) {
    app.get("/concepts/logit/log-odds")
        .await
        .assert_head()
        .title("Log odds: What is a logit? · gauss.fyi")
        .link("canonical", &url::to("/concepts/logit/log-odds"))
        .meta("og:image", &url::to("/og/logit/log-odds.png"))
        .schema("LearningResource");
}

#[laravel::test]
async fn the_home_and_about_pages_describe_the_site(app: Application) {
    let title = "Fun, interactive statistical explanations – gauss.fyi";
    let description = "Learn statistics with fun, interactive walkthroughs and explanations.";

    app.get("/")
        .await
        .assert_head()
        .title(title)
        .meta("og:title", title)
        .meta("twitter:title", title)
        .meta("description", description)
        .meta("og:description", description)
        .meta("twitter:description", description)
        .meta("og:image", &url::to("/og/home.png?v=fd4508c9"))
        .meta("twitter:image", &url::to("/og/home.png?v=fd4508c9"))
        .meta("og:url", &url::to("/"))
        .schema("WebSite")
        .schema("ItemList");

    app.get("/about")
        .await
        .assert_head()
        .meta("og:url", &url::to("/about"))
        .schema("AboutPage");
}

#[laravel::test]
async fn tag_pages_have_sharing_urls(app: Application) {
    app.get("/tags").await.assert_head().meta("og:url", &url::to("/tags"));
    app.get("/tags/regression")
        .await
        .assert_head()
        .meta("og:url", &url::to("/tags/regression"))
        .schema("BreadcrumbList");
}

#[laravel::test]
async fn lesson_aliases_redirect_permanently_to_their_canonical_pages(app: Application) {
    let sitemap = app.get("/sitemap.xml").await;
    for (&key, lesson) in app::routes::lesson_urls::LESSON_URLS.iter() {
        let (slug, simulation) = key.split_once('/').unwrap();
        let canonical = url::to(lesson.path);
        let response = app.get(lesson.path).await;
        response
            .assert_ok()
            .assert_inertia()
            .equals("concept.slug", slug)
            .equals("simulation", simulation);
        response
            .assert_head()
            .link("canonical", &canonical)
            .meta("og:url", &canonical);
        let entry = format!("<loc>{canonical}</loc>");
        if slug == "why-t" {
            sitemap.assert_dont_see(&entry);
        } else {
            sitemap.assert_see(&entry);
        }
        let fragment = lesson.redirect_fragment.map_or_else(String::new, |id| format!("#{id}"));
        for &old in &lesson.redirects {
            sitemap.assert_dont_see(&format!("<loc>{}</loc>", url::to(old)));
            app.get(old)
                .await
                .assert_moved_permanently()
                .assert_redirect_to(format!("{}{fragment}", lesson.path));
            app.get(format!("{old}?draft=1&via=old"))
                .await
                .assert_moved_permanently()
                .assert_redirect_to(format!("{}?draft=1&via=old{fragment}", lesson.path));
        }
    }
}
