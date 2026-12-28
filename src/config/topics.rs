use laravel::config::Section;
use laravel::config::app::Environment;

/// Topics visible by default when `APP_ENV=production` and `PUBLISHED_TOPICS` is unset.
pub const DEFAULT_PRODUCTION_TOPICS: &[&str] = &[
    "standard-deviation",
    "covariance",
    "correlation",
    "law-of-large-numbers",
    "sampling-distribution",
    "central-limit-theorem",
    "normal-distribution",
    "normal-curve",
    "normal-distributions-in-nature",
    "confidence-intervals",
    "p-values",
    "student-t",
    "degrees-of-freedom",
    "why-t-draft",
];

/// Controls which topics default to visible. In production, only
/// `DEFAULT_PRODUCTION_TOPICS` are enabled unless `PUBLISHED_TOPICS` lists another set (or `*` for all).
/// Outside production, every topic is enabled unless `PUBLISHED_TOPICS` restricts them.
#[derive(Clone, Section)]
pub struct Topics {
    /// Comma-separated topic slugs enabled by default, or `*` for all.
    #[env("PUBLISHED_TOPICS", separator = ",")]
    pub published: Vec<String>,
}

impl Topics {
    pub fn is_published_by_default(&self, slug: &str) -> bool {
        self.is_published_in(&laravel::config().app.env, slug)
    }

    pub fn is_published_in(&self, env: &Environment, slug: &str) -> bool {
        let configured: Vec<&str> = self
            .published
            .iter()
            .map(String::as_str)
            .map(str::trim)
            .filter(|entry| !entry.is_empty())
            .collect();

        if !configured.is_empty() {
            return configured.iter().any(|entry| *entry == "*" || *entry == slug);
        }

        if env.is_production() {
            return DEFAULT_PRODUCTION_TOPICS.contains(&slug);
        }

        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn production_defaults_to_the_published_topics() {
        let topics = Topics { published: vec![] };

        assert!(topics.is_published_in(&Environment::Production, "standard-deviation"));
        assert!(topics.is_published_in(&Environment::Production, "covariance"));
        assert!(topics.is_published_in(&Environment::Production, "correlation"));
        assert!(topics.is_published_in(&Environment::Production, "degrees-of-freedom"));
        assert!(topics.is_published_in(&Environment::Production, "law-of-large-numbers"));
        assert!(topics.is_published_in(&Environment::Production, "sampling-distribution"));
        assert!(topics.is_published_in(&Environment::Production, "central-limit-theorem"));
        assert!(topics.is_published_in(&Environment::Production, "normal-distribution"));
        assert!(topics.is_published_in(&Environment::Production, "normal-curve"));
        assert!(!topics.is_published_in(&Environment::Production, "t-distribution"));
        assert!(!topics.is_published_in(&Environment::Production, "why-t"));
        assert!(topics.is_published_in(&Environment::Production, "student-t"));
        assert!(topics.is_published_in(&Environment::Production, "why-t-draft"));
        assert!(topics.is_published_in(&Environment::Production, "normal-distributions-in-nature"));
        assert!(topics.is_published_in(&Environment::Production, "confidence-intervals"));
        assert!(topics.is_published_in(&Environment::Production, "p-values"));
        assert!(!topics.is_published_in(&Environment::Production, "sampling-distributions"));
        assert!(!topics.is_published_in(&Environment::Production, "linear-regression"));
        assert!(!topics.is_published_in(&Environment::Production, "interaction-effects"));
        assert!(!topics.is_published_in(&Environment::Production, "odds-ratio-collapsibility"));
        assert!(!topics.is_published_in(&Environment::Production, "marginalization"));
        assert!(!topics.is_published_in(&Environment::Production, "bayes-rule"));
    }

    #[test]
    fn non_production_enables_every_topic_by_default() {
        let topics = Topics { published: vec![] };

        for env in [Environment::Local, Environment::Staging, Environment::Testing] {
            assert!(topics.is_published_in(&env, "sampling-distributions"));
            assert!(topics.is_published_in(&env, "linear-regression"));
            assert!(topics.is_published_in(&env, "bayes-rule"));
            assert!(topics.is_published_in(&env, "interaction-effects"));
        }
    }

    #[test]
    fn explicit_published_topics_override_the_defaults() {
        let subset = Topics {
            published: vec![" normal-distributions-in-nature ".into(), "bayes-rule".into()],
        };
        assert!(subset.is_published_in(&Environment::Production, "bayes-rule"));
        assert!(!subset.is_published_in(&Environment::Production, "linear-regression"));

        let all = Topics {
            published: vec!["*".into()],
        };
        assert!(all.is_published_in(&Environment::Production, "bayes-rule"));
    }
}
