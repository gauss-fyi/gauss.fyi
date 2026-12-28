use laravel::config::Section;
use laravel::feature::{self, flag};

use crate::config::topics::Topics;
use crate::models::Concept;

#[flag(name = "topic:standard-deviation")]
pub fn topic_standard_deviation(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("standard-deviation")
}

#[flag(name = "topic:covariance")]
pub fn topic_covariance(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("covariance")
}

#[flag(name = "topic:correlation")]
pub fn topic_correlation(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("correlation")
}

#[flag(name = "topic:degrees-of-freedom")]
pub fn topic_degrees_of_freedom(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("degrees-of-freedom")
}

#[flag(name = "topic:binomial-distribution")]
pub fn topic_binomial_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("binomial-distribution")
}

#[flag(name = "topic:geometric-distribution")]
pub fn topic_geometric_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("geometric-distribution")
}

#[flag(name = "topic:poisson-distribution")]
pub fn topic_poisson_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("poisson-distribution")
}

#[flag(name = "topic:beta-distribution")]
pub fn topic_beta_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("beta-distribution")
}

#[flag(name = "topic:gamma-distribution")]
pub fn topic_gamma_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("gamma-distribution")
}

#[flag(name = "topic:chi-square-distribution")]
pub fn topic_chi_square_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("chi-square-distribution")
}

#[flag(name = "topic:cauchy-distribution")]
pub fn topic_cauchy_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("cauchy-distribution")
}

#[flag(name = "topic:weibull-distribution")]
pub fn topic_weibull_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("weibull-distribution")
}

#[flag(name = "topic:normal-distribution")]
pub fn topic_normal_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("normal-distribution")
}

#[flag(name = "topic:normal-curve")]
pub fn topic_normal_curve(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("normal-curve")
}

#[flag(name = "topic:student-t")]
pub fn topic_student_t(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("student-t")
}

#[flag(name = "topic:t-distribution")]
pub fn topic_t_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("t-distribution")
}

#[flag(name = "topic:why-t")]
pub fn topic_why_t(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("why-t")
}

#[flag(name = "topic:why-t-draft")]
pub fn topic_why_t_draft(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("why-t-draft")
}

#[flag(name = "topic:normal-distributions-in-nature")]
pub fn topic_normal_distributions_in_nature(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("normal-distributions-in-nature")
}

#[flag(name = "topic:sampling-distribution")]
pub fn topic_sampling_distribution(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("sampling-distribution")
}

#[flag(name = "topic:law-of-large-numbers")]
pub fn topic_law_of_large_numbers(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("law-of-large-numbers")
}

#[flag(name = "topic:central-limit-theorem")]
pub fn topic_central_limit_theorem(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("central-limit-theorem")
}

#[flag(name = "topic:when-the-clt-fails")]
pub fn topic_when_the_clt_fails(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("when-the-clt-fails")
}

#[flag(name = "topic:confidence-intervals")]
pub fn topic_confidence_intervals(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("confidence-intervals")
}

#[flag(name = "topic:p-values")]
pub fn topic_p_values(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("p-values")
}

#[flag(name = "topic:sampling-distributions")]
pub fn topic_sampling_distributions(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("sampling-distributions")
}

#[flag(name = "topic:linear-regression")]
pub fn topic_linear_regression(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("linear-regression")
}

#[flag(name = "topic:interaction-effects")]
pub fn topic_interaction_effects(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("interaction-effects")
}

#[flag(name = "topic:odds-ratio-collapsibility")]
pub fn topic_odds_ratio_collapsibility(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("odds-ratio-collapsibility")
}

#[flag(name = "topic:marginalization")]
pub fn topic_marginalization(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("marginalization")
}

#[flag(name = "topic:logit")]
pub fn topic_logit(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("logit")
}

#[flag(name = "topic:bayes-rule")]
pub fn topic_bayes_rule(topics: Section<Topics>) -> bool {
    topics.is_published_by_default("bayes-rule")
}

pub fn topic_flag_name(slug: &str) -> String {
    format!("topic:{slug}")
}

pub async fn is_topic_enabled(slug: &str) -> laravel::Result<bool> {
    match slug {
        "standard-deviation" => feature::active(topic_standard_deviation).await,
        "covariance" => feature::active(topic_covariance).await,
        "correlation" => feature::active(topic_correlation).await,
        "degrees-of-freedom" => feature::active(topic_degrees_of_freedom).await,
        "binomial-distribution" => feature::active(topic_binomial_distribution).await,
        "geometric-distribution" => feature::active(topic_geometric_distribution).await,
        "poisson-distribution" => feature::active(topic_poisson_distribution).await,
        "beta-distribution" => feature::active(topic_beta_distribution).await,
        "gamma-distribution" => feature::active(topic_gamma_distribution).await,
        "chi-square-distribution" => feature::active(topic_chi_square_distribution).await,
        "cauchy-distribution" => feature::active(topic_cauchy_distribution).await,
        "weibull-distribution" => feature::active(topic_weibull_distribution).await,
        "normal-distribution" => feature::active(topic_normal_distribution).await,
        "normal-curve" => feature::active(topic_normal_curve).await,
        "student-t" => feature::active(topic_student_t).await,
        "t-distribution" => feature::active(topic_t_distribution).await,
        "why-t" => feature::active(topic_why_t).await,
        "why-t-draft" => feature::active(topic_why_t_draft).await,
        "normal-distributions-in-nature" => feature::active(topic_normal_distributions_in_nature).await,
        "sampling-distribution" => feature::active(topic_sampling_distribution).await,
        "law-of-large-numbers" => feature::active(topic_law_of_large_numbers).await,
        "central-limit-theorem" => feature::active(topic_central_limit_theorem).await,
        "when-the-clt-fails" => feature::active(topic_when_the_clt_fails).await,
        "confidence-intervals" => feature::active(topic_confidence_intervals).await,
        "p-values" => feature::active(topic_p_values).await,
        "sampling-distributions" => feature::active(topic_sampling_distributions).await,
        "linear-regression" => feature::active(topic_linear_regression).await,
        "interaction-effects" => feature::active(topic_interaction_effects).await,
        "odds-ratio-collapsibility" => feature::active(topic_odds_ratio_collapsibility).await,
        "marginalization" => feature::active(topic_marginalization).await,
        "logit" => feature::active(topic_logit).await,
        "bayes-rule" => feature::active(topic_bayes_rule).await,
        other => Ok(laravel::config().section::<Topics>().is_published_by_default(other)),
    }
}

pub async fn visible_concepts() -> laravel::Result<Vec<Concept>> {
    let concepts = Concept::query().order_by(Concept::position.asc()).get().await?;
    let mut visible = Vec::with_capacity(concepts.len());

    for concept in concepts {
        // Keep unlisted lessons and saved explorations accessible by direct URL.
        if matches!(
            concept.slug.as_str(),
            "sampling-distributions" | "why-t" | "t-distribution" | "when-the-clt-fails"
        ) {
            continue;
        }
        if is_topic_enabled(&concept.slug).await? {
            visible.push(concept);
        }
    }

    Ok(visible)
}
