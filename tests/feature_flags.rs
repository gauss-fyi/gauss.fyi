use app::config::topics::DEFAULT_PRODUCTION_TOPICS;
use app::features;
use app::models::{Concept, Exploration};
use laravel::feature;
use laravel::model::create;
use laravel::testing::prelude::*;
use laravel::url;

fn production_defaults_app() -> Application {
    app::testing::configure()
        .with_env("PUBLISHED_TOPICS", DEFAULT_PRODUCTION_TOPICS.join(","))
        .create()
}

fn custom_subset_app() -> Application {
    app::testing::configure()
        .with_env("PUBLISHED_TOPICS", "normal-distributions-in-nature,bayes-rule")
        .create()
}

#[laravel::test(app = production_defaults_app)]
async fn only_enabled_topics_appear_on_the_index_and_in_the_menu(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Index")
        .has_count("concepts", 14)
        .equals("concepts.0.slug", "standard-deviation")
        .equals("concepts.1.slug", "covariance")
        .equals("concepts.2.slug", "correlation")
        .equals(
            "concepts.2.summary",
            "Learn about statistical correlation and explore different ways of measuring it.",
        )
        .equals("concepts.3.slug", "law-of-large-numbers")
        .equals("concepts.4.slug", "sampling-distribution")
        .equals("concepts.4.title", "What is the sampling distribution?")
        .equals(
            "concepts.4.summary",
            "Learn what sampling distributions are and how they make frequentist statistical inference possible.",
        )
        .equals("concepts.5.slug", "central-limit-theorem")
        .equals("concepts.6.slug", "confidence-intervals")
        .equals(
            "concepts.6.summary",
            "Learn how the sampling distribution is used to construct confidence intervals.",
        )
        .equals("concepts.7.slug", "p-values")
        .equals("concepts.7.title", "What is a p-value?")
        .equals("concepts.8.slug", "degrees-of-freedom")
        .equals("concepts.9.slug", "why-t-draft")
        .equals("concepts.10.slug", "normal-distribution")
        .equals("concepts.10.title", "What is the normal distribution?")
        .equals(
            "concepts.10.summary",
            "A brief explanation of the normal distribution and its properties.",
        )
        .equals("concepts.11.slug", "normal-curve")
        .equals("concepts.11.title", "What is the formula for the normal distribution?")
        .equals("concepts.12.slug", "normal-distributions-in-nature")
        .equals("concepts.13.slug", "student-t")
        .has_count("sections", 3)
        .equals("sections.2.title", "Probability Distributions")
        .has_count("topics", 14)
        .equals("topics.2.slug", "correlation")
        .equals("topics.3.slug", "law-of-large-numbers")
        .equals("topics.4.slug", "sampling-distribution")
        .equals("topics.5.slug", "central-limit-theorem")
        .equals("topics.6.slug", "confidence-intervals")
        .equals("topics.7.slug", "p-values")
        .equals("topics.8.slug", "degrees-of-freedom")
        .equals("topics.9.slug", "why-t-draft")
        .equals("topics.10.slug", "normal-distribution")
        .equals("topics.11.slug", "normal-curve");

    app.get("/concepts/p-values")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/PValues")
        .equals("content.null-hypothesis.title", "What is a p-value?");

    app.get("/concepts/confidence-intervals")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/ConfidenceIntervals")
        .equals("content.mean.title", "What is a confidence interval?");

    app.get("/concepts/correlation")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Correlation")
        .equals("content.pearson.title", "What is correlation and how is it measured?");

    app.get("/concepts/sampling-distribution/sample-means")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/CatSampling")
        .equals("content.sample-means.title", "What is the sampling distribution?")
        .equals("content.sample-means.blocks.step-2.label", "Drawing a sample")
        .equals(
            "content.sample-means.blocks.step-3.title",
            "What is the sampling distribution and how do we use it?",
        );

    app.get("/concepts/degrees-of-freedom/free-values").await.assert_ok();
    app.get("/concepts/normal-distribution")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/NormalDistribution")
        .equals("content.bell-curve.title", "What is the normal distribution?");
    app.get("/concepts/standard-error/mean")
        .await
        .assert_moved_permanently()
        .assert_redirect_to("/concepts/sampling-distribution/sample-means#standard-error");
    for old in ["/concepts/normal-curve", "/concepts/normal-curve/formula"] {
        app.get(old)
            .await
            .assert_moved_permanently()
            .assert_redirect_to("/concepts/normal-distribution/formula");
    }
    app.get("/concepts/normal-distribution/formula")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/NormalCurve")
        .equals(
            "content.formula.title",
            "What is the formula for the normal distribution?",
        )
        .equals("content.formula.blocks.step-1.title", "What is the normal curve?");
}

#[laravel::test(app = production_defaults_app)]
async fn hidden_topics_return_not_found_and_stay_out_of_the_sitemap(app: Application) -> laravel::Result<()> {
    for slug in [
        "binomial-distribution",
        "geometric-distribution",
        "poisson-distribution",
        "beta-distribution",
        "gamma-distribution",
        "chi-square-distribution",
        "weibull-distribution",
        "cauchy-distribution",
        "sampling-distributions",
        "linear-regression",
        "interaction-effects",
        "odds-ratio-collapsibility",
        "marginalization",
        "logit",
        "bayes-rule",
    ] {
        app.get(format!("/concepts/{slug}")).await.assert_not_found();
    }

    app.get("/concepts/t-distribution")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("simulation", "overview");
    app.get("/concepts/why-t")
        .await
        .assert_ok()
        .assert_inertia()
        .equals(
            "concept.title",
            "Why do we use Student’s t-distribution instead of the normal distribution?",
        )
        .equals(
            "content.sampling-error.blocks.step-3.label",
            "What the t-distribution does",
        );
    app.get("/concepts/why-t/cat-whiskers").await.assert_not_found();
    app.get("/concepts/why-t/sampling-error").await.assert_not_found();
    app.get("/concepts/t-distribution/formula").await.assert_not_found();
    app.get("/concepts/sampling-distributions/averages")
        .await
        .assert_not_found();
    app.get("/concepts/linear-regression/heights").await.assert_not_found();
    app.get("/concepts/bayes-rule/librarian-or-farmer")
        .await
        .assert_not_found();
    app.get("/tags/bayes").await.assert_not_found();
    app.get("/tags/interaction-effects").await.assert_not_found();

    let sitemap = app.get("/sitemap.xml").await;
    sitemap
        .assert_ok()
        .assert_see(&url::to("/concepts/standard-deviation"))
        .assert_see(&url::to("/concepts/covariance"))
        .assert_see(&url::to("/concepts/correlation"))
        .assert_see(&url::to("/concepts/confidence-intervals"))
        .assert_see(&url::to("/concepts/p-values"))
        .assert_see(&url::to("/concepts/degrees-of-freedom/free-values"))
        .assert_see(&format!("<loc>{}</loc>", url::to("/concepts/normal-distribution")))
        .assert_see(&url::to("/concepts/law-of-large-numbers"))
        .assert_see(&url::to("/concepts/central-limit-theorem"))
        .assert_dont_see("/concepts/when-the-clt-fails")
        .assert_dont_see("/concepts/cauchy-distribution")
        .assert_dont_see("/concepts/binomial-distribution")
        .assert_dont_see("/concepts/standard-error")
        .assert_see(&url::to("/concepts/normal-distribution/formula"))
        .assert_see("/concepts/t-distribution</loc>")
        .assert_see("/concepts/why-t</loc>")
        .assert_dont_see("/concepts/why-t-draft")
        .assert_see(&url::to("/concepts/normal-distributions-in-nature/genetics"))
        .assert_see(&url::to("/concepts/sampling-distribution/sample-means"))
        .assert_dont_see("/concepts/sampling-distributions")
        .assert_dont_see("/concepts/linear-regression")
        .assert_dont_see("bayes-rule")
        .assert_dont_see("interaction-effects")
        .assert_dont_see("/tags/bayes");

    let bayes = Concept::query()
        .filter(Concept::slug.eq("bayes-rule"))
        .first_or_fail()
        .await?;
    let exploration = create!(Exploration {
        id: "hiddenEXP1",
        concept_id: bayes.id,
        state: json!({ "step": 0 }),
        seed: 1_i64,
    })
    .await?;

    app.get(format!("/e/{}", exploration.id)).await.assert_not_found();

    Ok(())
}

#[laravel::test(app = production_defaults_app)]
async fn enabling_a_feature_flag_exposes_its_topic_and_tags(app: Application) {
    feature::fake(features::topic_bayes_rule, true);

    app.get("/concepts/bayes-rule/librarian-or-farmer")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/BayesRule");

    app.get("/tags/bayes")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Tags/Show")
        .has_count("concepts", 1)
        .equals("concepts.0.slug", "bayes-rule");
}

#[laravel::test(app = custom_subset_app)]
async fn published_topics_env_selects_an_explicit_subset(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .has_count("concepts", 2)
        .equals("concepts.0.slug", "bayes-rule")
        .equals("concepts.1.slug", "normal-distributions-in-nature");

    app.get("/concepts/linear-regression").await.assert_not_found();
    app.get("/concepts/bayes-rule").await.assert_ok();
}
