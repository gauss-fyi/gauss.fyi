use app::models::Concept;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_index_lists_concepts_in_order(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Index")
        .first("concepts", |concept| {
            concept.equals("slug", "standard-deviation").equals("position", 0).etc()
        })
        .equals("concepts.0.level", "Beginner")
        .equals("concepts.1.slug", "covariance")
        .equals("concepts.2.slug", "correlation")
        .equals("concepts.3.slug", "law-of-large-numbers")
        .equals("concepts.4.slug", "sampling-distribution")
        .equals("concepts.5.slug", "central-limit-theorem")
        .equals("concepts.6.slug", "confidence-intervals")
        .equals("concepts.7.slug", "p-values")
        .equals("concepts.8.slug", "degrees-of-freedom")
        .equals("concepts.8.level", "Intermediate")
        .equals("concepts.9.slug", "why-t-draft")
        .equals("concepts.16.slug", "normal-distribution")
        .equals("concepts.17.slug", "normal-curve")
        .equals("concepts.18.slug", "normal-distributions-in-nature")
        .equals("concepts.19.slug", "student-t")
        .equals("concepts.26.slug", "weibull-distribution")
        .equals("concepts.27.slug", "cauchy-distribution");

    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_see("/concepts/why-t</loc>")
        .assert_dont_see("/concepts/why-t/cat-whiskers")
        .assert_dont_see("/concepts/why-t/sampling-error")
        .assert_dont_see("/concepts/t-distribution/formula");
}

#[laravel::test]
async fn normal_distribution_has_one_editable_interactive_curve(app: Application) -> laravel::Result<()> {
    app.get("/concepts/normal-distribution")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/NormalDistribution")
        .equals("concept.title", "What is the normal distribution?")
        .equals("content.bell-curve.title", "What is the normal distribution?")
        .equals("content.bell-curve.blocks.step-1.title", "The bell curve");
    let step = app::cms::editable_step("normal-distribution", "bell-curve", "step-1").await?;
    assert_eq!(step.body.matches("{{curve}}").count(), 1);
    for link in [
        "/concepts/normal-distribution/formula#distance-from-the-mean",
        "/concepts/sampling-distribution/sample-means#normal-approximation",
        "/concepts/normal-distributions-in-nature/genetics#two-copies",
        "/concepts/normal-distributions-in-nature/measurement#watch-errors-accumulate",
        "/concepts/normal-distributions-in-nature/diffusion#watch-particles-spread",
        "[@yengo2022]",
        "[@einstein1905]",
    ] {
        assert!(step.body.contains(link), "missing {link}");
    }
    assert!(step.body.contains(r"$$z=\frac{x-\mu}{\sigma}$$"));
    assert!(step.body.contains(r"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}"));
    assert_eq!(step.slots.0, app::cms::extract_slots(&step.body));
    Ok(())
}

#[laravel::test]
async fn normal_curve_loads_the_editable_formula_and_likelihood_steps(app: Application) -> laravel::Result<()> {
    app.get("/concepts/normal-distribution/formula")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/NormalCurve")
        .equals("simulation", "formula")
        .equals("content.formula.blocks.step-2.label", "Height and probability")
        .equals("content.formula.blocks.step-7.label", "Likelihood connection");

    let formula = r"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$";
    for index in [1, 2, 3, 6, 7] {
        let key = format!("step-{index}");
        let step = app::cms::editable_step("normal-curve", "formula", &key).await?;
        assert!(step.body.split("\n\n").take(2).any(|part| part == formula), "{key}");
        assert_eq!(step.body.matches(formula).count(), 1);
    }

    let block = app::cms::editable_step("normal-curve", "formula", "step-3").await?;
    let (lesson, refresher) = block.body.split_once(":::details ").expect("z-score refresher");
    assert!(lesson.contains(r"$$z=\frac{x-\mu}{\sigma}$$"));
    assert!(!lesson.contains("residual"));
    assert_eq!(block.title, "The deviation of x from the mean");
    assert_eq!(block.label, "Deviation from the mean");
    assert!(lesson.contains(r"subtract the mean $\mu$ from each value $x$ and square the result"));
    assert!(lesson.contains(r"in the normal function we divide by $2\sigma^2$"));
    assert!(!lesson.contains("sample"));
    assert!(!lesson.contains(r"z^2="));
    assert!(refresher.split_once("\n:::").unwrap().0.contains("{{distance}}"));

    let shape = app::cms::editable_step("normal-curve", "formula", "step-4").await?;
    assert!(!shape.body.starts_with(formula));
    assert_eq!(shape.label, "Making it bell shaped");
    let (intro, after_plot) = shape.body.split_once("{{shape}}").expect("bell shape graph");
    assert!(intro.trim_end().ends_with("Look what happens when we plot $-z^2/2$."));
    let (definition, exponent) = intro
        .split_once(r"z^2=\left(\frac{x-\mu}{\sigma}\right)^2")
        .expect("squared z-score");
    assert!(definition.contains(r"$$z=\frac{x-\mu}{\sigma}$$"));
    let (exponential, area) = after_plot.split_once("{{bellHeights}}").expect("unscaled heights");
    assert!(exponential.contains(r"### Exponentiating $-\frac{z^2}{2}$"));
    assert!(!exponential.contains("bounding probability distributions"));
    assert!(exponential.contains("from $-4$ to $4$ in increments of $0.1$"));
    assert!(exponential.contains(r"e^{-z^2/2}=e^{-\frac{(x-\mu)^2}{2\sigma^2}}"));
    assert!(
        area.trim_start()
            .starts_with("This shape now *almost* perfectly resembles the normal curve.")
    );
    assert!(!area.contains("0.71"));
    assert!(area.contains(r"\int_{-2}^{2}e^{-z^2/2}"));
    assert!(exponent.contains(r"-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}"));

    let scaling = app::cms::editable_step("normal-curve", "formula", "step-5").await?;
    assert!(!scaling.body.starts_with(formula));
    assert_eq!(scaling.label, "To a probability distribution");
    assert_eq!(
        scaling.title,
        "Why do we divide by σ√(2π) to scale to a probability distribution?"
    );
    let (calculation, conclusion) = scaling.body.split_once("{{area}}").expect("area graph");
    let (_, fraction) = calculation
        .split_once(r"\int_{-\infty}^{\infty} e^{-z^2/2}")
        .expect("total area");
    assert!(fraction.contains(r"\int_{-2}^{2} e^{-z^2/2}"));
    assert!(fraction.contains(r"\frac{2.393}{2.51} \approx 0.95"));
    assert!(conclusion.contains(r"$\sigma\sqrt{2\pi}$"));
    Ok(())
}

#[laravel::test]
async fn normal_log_likelihood_uses_live_values_from_the_three_observations(_app: Application) -> laravel::Result<()> {
    let lesson = app::cms::editable_step("normal-curve", "formula", "step-7").await?;
    let (examples, logs) = lesson
        .body
        .split_once("### Log likelihood")
        .expect("log likelihood example");
    assert!(examples.contains("{{one}}") && examples.contains("{{many}}"));
    assert!(!examples.contains("most probable"));
    assert!(logs.contains("very, very small"));
    let (intro, example) = logs.split_once("{{logSum}}").expect("sum of logs");
    assert!(intro.contains("*underflow*") && intro.contains("positive values"));
    assert!(intro.contains("We round only for display."));
    let (_, conclusion) = example.split_once("{{exponentiate}}").expect("recovered likelihood");
    assert!(conclusion.contains("strictly increasing") && conclusion.contains("same parameter estimates"));
    assert_eq!(lesson.slots.0, app::cms::extract_slots(&lesson.body));
    Ok(())
}

#[laravel::test]
async fn student_t_lessons_have_their_own_editable_steps(app: Application) {
    for (slug, page, key, first) in [
        ("student-t", "overview", "step-1", "Heavier tails"),
        ("t-distribution", "formula", "step-1", "Two curves"),
        ("why-t", "cat-whiskers", "step-1", "From z to t"),
        ("why-t", "sampling-error", "clinical-trial", "A small experiment"),
        ("why-t-draft", "sampling-error", "step-1", "Sampling uncertainty"),
    ] {
        app.get(app::routes::lesson_urls::path(slug, page))
            .await
            .assert_ok()
            .assert_inertia()
            .component("Concepts/StudentT")
            .equals("simulation", page)
            .equals(&format!("content.{page}.blocks.{key}.label"), first);
    }
    app.get("/concepts/why-t/formula").await.assert_not_found();
}

#[laravel::test]
async fn a_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/normal-distributions-in-nature")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/NormalInNature")
        .equals("concept.title", "Why do normal distributions show up in nature?")
        .equals("content.genetics.blocks.step-5.label", "Normally distributed heights")
        .equals("content.measurement.blocks.step-5.label", "Normally distributed errors")
        .equals(
            "content.diffusion.blocks.step-5.label",
            "Normally distributed positions",
        )
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn every_concept_has_a_page_component(app: Application) -> laravel::Result<()> {
    for concept in Concept::query().get().await? {
        if concept.slug == "when-the-clt-fails" {
            // The old URLs redirect. Its component still renders saved explorations.
            continue;
        }
        app.get(app::routes::lesson_urls::path(&concept.slug, &concept.simulations[0]))
            .await
            .assert_ok()
            .assert_inertia()
            .component(&concept.component);
    }

    Ok(())
}

#[laravel::test]
async fn an_unknown_concept_is_not_found(app: Application) {
    app.get("/concepts/no-such-concept").await.assert_not_found();
}

#[laravel::test]
async fn each_simulation_has_its_own_url(app: Application) {
    for simulation in ["measurement", "genetics", "diffusion"] {
        app.get(format!("/concepts/normal-distributions-in-nature/{simulation}"))
            .await
            .assert_ok()
            .assert_inertia()
            .component("Concepts/NormalInNature")
            .equals("simulation", simulation);
    }
}

#[laravel::test]
async fn an_unknown_simulation_is_not_found(app: Application) {
    app.get("/concepts/normal-distributions-in-nature/weather")
        .await
        .assert_not_found();
}

#[laravel::test]
async fn the_sampling_distributions_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/sampling-distributions")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/SamplingDistributions")
        .equals(
            "concept.title",
            "Why are sample means normally distributed for any population?",
        )
        .satisfies("concept.summary", |summary: String| {
            summary.starts_with("See how the distribution of sample means")
        })
        .equals("concept.simulations", json!(["averages"]))
        .equals("simulation", serde_json::Value::Null)
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn the_averages_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/sampling-distributions/averages")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/SamplingDistributions")
        .equals("simulation", "averages");
}

#[laravel::test]
async fn a_simulation_belongs_to_its_own_concept(app: Application) {
    app.get("/concepts/sampling-distributions/genetics")
        .await
        .assert_not_found();
    app.get("/concepts/normal-distributions-in-nature/averages")
        .await
        .assert_not_found();
}

#[laravel::test]
async fn every_page_shares_the_topics_menu(app: Application) {
    app.get("/concepts/normal-distributions-in-nature/genetics")
        .await
        .assert_inertia()
        .equals("topics.0.slug", "standard-deviation")
        .equals("topics.18.slug", "normal-distributions-in-nature")
        .equals("topics.18.simulations.0.label", "Genetics");
}

#[laravel::test]
async fn the_bayes_rule_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/bayes-rule")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/BayesRule")
        .equals("concept.title", "How does Bayes' rule work?")
        .equals("concept.position", 11)
        .equals("concept.simulations", json!(["librarian-or-farmer"]))
        .equals("simulation", serde_json::Value::Null)
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn the_librarian_or_farmer_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/bayes-rule/librarian-or-farmer")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/BayesRule")
        .equals("simulation", "librarian-or-farmer");

    app.get("/concepts/bayes-rule/genetics").await.assert_not_found();
}

#[laravel::test]
async fn the_marginalization_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/marginalization")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Marginalization")
        .equals("concept.title", "What does it mean to marginalize?")
        .equals("concept.position", 16)
        .equals("concept.simulations", json!(["treatment-study"]))
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn the_treatment_study_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/marginalization/treatment-study")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Marginalization")
        .equals("simulation", "treatment-study");
    app.get("/concepts/marginalization/averages").await.assert_not_found();
}

#[laravel::test]
async fn the_interaction_effects_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/interaction-effects")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/InteractionEffects")
        .equals("concept.level", "Advanced")
        .equals("concept.title", "How do interaction effects work in regression?")
        .equals("concept.position", 13)
        .equals("concept.simulations", json!(["blood-pressure"]))
        .equals("simulation", serde_json::Value::Null)
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn the_blood_pressure_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/interaction-effects/blood-pressure")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/InteractionEffects")
        .equals("concept.level", "Advanced")
        .equals("simulation", "blood-pressure");
    app.get("/concepts/interaction-effects/averages")
        .await
        .assert_not_found();
}

#[laravel::test]
async fn the_topics_menu_lists_interaction_effects(app: Application) -> laravel::Result<()> {
    let topics = app::features::visible_concepts().await?;
    let place = topics
        .iter()
        .position(|concept| concept.slug == "interaction-effects")
        .expect("the concept is in the catalog");

    app.get("/")
        .await
        .assert_inertia()
        .equals(&format!("topics.{place}.slug"), "interaction-effects")
        .equals(&format!("topics.{place}.simulations.0.label"), "Blood pressure");

    Ok(())
}

#[laravel::test]
async fn the_logit_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/logit")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Logit")
        .equals("concept.title", "What is a logit?")
        .equals("concept.simulations", json!(["log-odds"]))
        .equals("simulation", serde_json::Value::Null)
        .equals("exploration", serde_json::Value::Null);
}

#[laravel::test]
async fn the_log_odds_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/logit/log-odds")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Logit")
        .equals("simulation", "log-odds");
    app.get("/concepts/logit/averages").await.assert_not_found();
}

#[laravel::test]
async fn the_standard_deviation_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/standard-deviation")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/StandardDeviation")
        .equals("concept.title", "What is a standard deviation?")
        .equals("concept.simulations", json!(["spread"]))
        .equals("simulation", serde_json::Value::Null);
}

#[laravel::test]
async fn the_spread_simulation_has_its_own_url(app: Application) {
    app.get("/concepts/standard-deviation/spread")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/StandardDeviation")
        .equals("simulation", "spread");
    app.get("/concepts/standard-deviation/log-odds")
        .await
        .assert_not_found();
}

#[laravel::test]
async fn the_index_groups_questions_into_sections(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Index")
        .has_count("sections", 6)
        .equals("sections.0.title", "Statistics Basics")
        .has_count("sections.0.concepts", 3)
        .equals("sections.0.concepts.0.slug", "standard-deviation")
        .equals("sections.0.concepts.1.slug", "covariance")
        .equals("sections.0.concepts.2.slug", "correlation")
        .equals("sections.1.title", "Basics of Frequentist Statistical Inference")
        .equals("sections.1.concepts.0.slug", "law-of-large-numbers")
        .equals("sections.1.concepts.1.slug", "sampling-distribution")
        .equals("sections.1.concepts.2.slug", "central-limit-theorem")
        .equals("sections.1.concepts.5.slug", "degrees-of-freedom")
        .equals("sections.1.concepts.6.slug", "why-t-draft")
        .equals("sections.2.concepts.0.slug", "bayes-rule")
        .equals("sections.3.title", "Least squares regression")
        .equals("sections.3.concepts.0.slug", "linear-regression")
        .equals("sections.4.title", "Logistic regression")
        .equals("sections.4.concepts.0.slug", "logit")
        .has_count("sections.4.concepts", 3)
        .equals("sections.5.title", "Probability Distributions")
        .has_count("sections.5.concepts", 12)
        .equals("sections.5.concepts.0.slug", "normal-distribution")
        .equals("sections.5.concepts.3.slug", "student-t");
}

#[laravel::test]
async fn distribution_drafts_have_one_canonical_url_and_an_editable_introduction(app: Application) {
    for kind in [
        "binomial",
        "geometric",
        "poisson",
        "beta",
        "gamma",
        "chi-square",
        "weibull",
        "cauchy",
    ] {
        let path = format!("/concepts/{kind}-distribution");
        app.get(&path)
            .await
            .assert_ok()
            .assert_inertia()
            .component("Concepts/Distribution")
            .equals("simulation", "overview")
            .equals("content.overview.blocks.step-1.body", "{{distribution}}");
        app.get(format!("{path}/overview"))
            .await
            .assert_moved_permanently()
            .assert_redirect_to(&path);
    }
}

#[laravel::test]
async fn the_covariance_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/covariance/paired-data")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Covariance")
        .equals("concept.title", "What is covariance?")
        .equals("simulation", "paired-data");
    app.get("/concepts/covariance/spread").await.assert_not_found();
}

#[laravel::test]
async fn the_degrees_of_freedom_concept_renders_its_own_page(app: Application) {
    app.get("/concepts/degrees-of-freedom/free-values")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/DegreesOfFreedom")
        .equals("concept.title", "What are degrees of freedom and why do we use them?")
        .equals("simulation", "free-values");
}

#[laravel::test]
async fn sample_spread_and_variance_bias_use_deviations(app: Application) -> laravel::Result<()> {
    let spread = app::cms::editable_step("standard-deviation", "spread", "step-3").await?;
    app.get("/concepts/standard-deviation/spread")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("content.spread.blocks.step-3.title", "Calculate deviations");
    assert!(spread.body.contains("difference between a value and the mean"));
    assert!(!spread.body.contains("residual"));

    let bias = app::cms::editable_step("degrees-of-freedom", "free-values", "variance-bias").await?;
    assert!(
        bias.body
            .contains(r"deviation from the sample mean $(x_i - \bar{x})$ as $d_i$")
    );
    assert!(bias.body.contains("The deviations sum to zero"));
    assert!(!bias.body.contains("$r_i$"));
    assert!(
        !bias
            .body
            .replace("{{residual}}", "")
            .replace("{{residualAndError}}", "")
            .contains("residual")
    );
    assert_eq!(app::cms::extract_slots(&bias.body), bias.slots.0);
    Ok(())
}

#[laravel::test]
async fn correlation_has_one_editable_step_per_method(app: Application) -> laravel::Result<()> {
    app.get("/concepts/correlation")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/Correlation")
        .equals("concept.title", "What is correlation and how is it measured?")
        .equals("content.pearson.title", "What is correlation and how is it measured?")
        .equals("content.pearson.blocks.step-1.label", "What is correlation?")
        .equals("content.pearson.blocks.step-2.label", "Pearson’s r")
        .equals("content.pearson.blocks.step-3.label", "Spearman’s rho")
        .equals("content.pearson.blocks.step-4.label", "Phi")
        .equals("content.pearson.blocks.step-5.label", "Cramér’s V")
        .equals("content.pearson.blocks.step-6.label", "Other methods");
    for (key, slots) in [
        ("step-1", vec!["plot"]),
        ("step-2", vec!["plot", "calculation"]),
        ("step-3", vec!["plot", "rankCalculation"]),
        ("step-4", vec!["cats", "counts", "expectedA", "phiCalculation"]),
        ("step-5", vec!["cats", "split", "chiSquare", "cramersV"]),
        ("step-6", vec![]),
    ] {
        let step = app::cms::editable_step("correlation", "pearson", key).await?;
        assert_eq!(app::cms::extract_slots(&step.body), slots);
        assert_eq!(step.slots.0, slots);
        assert_eq!(step.body.contains(r"$$\rho="), key == "step-3");
        if key == "step-3" {
            let (_, after_table) = step.body.split_once("{{rankCalculation}}").unwrap();
            assert!(after_table.contains("/concepts/correlation#pearsons-r"));
            assert!(after_table.contains(r"$$\rho="));
        }
        if key == "step-4" {
            let (_, after_table) = step.body.split_once("{{counts}}").unwrap();
            let (explanation, _) = after_table.split_once("{{phiCalculation}}").unwrap();
            assert!(explanation.contains("marginal totals"));
            assert!(explanation.contains("values of $a$, $b$, $c$, and $d$ from a two-by-two table"));
            assert!(explanation.contains(r"$$\phi="));
        }
        if key == "step-6" {
            assert!(!step.body.contains("cat "));
            assert!(!step.body.contains("cats"));
            assert!(step.body.contains("a binary variable and a continuous variable"));
            let sections = step.body.split("### ").skip(1).collect::<Vec<_>>();
            assert_eq!(sections.len(), 3);
            for (section, count) in sections.iter().zip([4, 2, 2]) {
                assert_eq!(section.matches("en.wikipedia.org/wiki/").count(), count);
                for method in section.lines().filter(|line| line.starts_with("- [")) {
                    assert!(method.contains(") "), "Missing usage note for {method}");
                }
            }
        }
        assert_eq!(step.body.contains("en.wikipedia.org/wiki/"), key == "step-6");
    }
    Ok(())
}

#[laravel::test]
async fn central_limit_examples_share_one_lesson(app: Application) {
    for path in ["/concepts/when-the-clt-fails", "/concepts/when-the-clt-fails/examples"] {
        app.get(path)
            .await
            .assert_moved_permanently()
            .assert_redirect_to("/concepts/central-limit-theorem");
    }
    app.get("/concepts/central-limit-theorem")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("content.sample-means.blocks.step-2.label", "Population shape & N")
        .equals(
            "content.sample-means.blocks.step-2.title",
            "Relationship between population shape and sample size",
        )
        .equals("content.sample-means.blocks.step-4.label", "Why standard normal?")
        .equals("content.sample-means.blocks.step-5.label", "Why finite variance?")
        .equals("content.sample-means.blocks.step-6.label", "Dependent observations");
    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_dont_see("when-the-clt-fails");
}

#[laravel::test]
async fn law_of_large_numbers_has_one_editable_illustration(app: Application) -> laravel::Result<()> {
    app.get("/concepts/law-of-large-numbers")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Concepts/LawOfLargeNumbers")
        .equals("simulation", "overview")
        .equals("content.overview.blocks.step-1.title", "Sample proportions and means");
    let step = app::cms::editable_step("law-of-large-numbers", "overview", "step-1").await?;
    assert_eq!(app::cms::extract_slots(&step.body), ["illustration"]);
    assert_eq!(step.slots.0, ["illustration"]);
    let (intro, survey) = step.body.split_once("{{illustration}}").unwrap();
    assert!(intro.contains("### Independence"));
    assert!(intro.contains("gambler's fallacy"));
    assert!(intro.contains("### Identically distributed"));
    assert!(survey.contains("### Handling violations of i.i.d. in practice"));
    Ok(())
}
