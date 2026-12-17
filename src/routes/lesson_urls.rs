use std::collections::BTreeMap;
use std::sync::LazyLock;

use laravel::prelude::*;
use serde::Deserialize;

use crate::http::handlers::{concept_simulations, concepts::DraftQuery};
use crate::models::Concept;

// The keys are stable CMS identifiers shared with the editor and saved explorations.
#[derive(Deserialize)]
pub struct LessonUrl {
    pub path: &'static str,
    pub redirect_fragment: Option<&'static str>,
    #[serde(borrow)]
    pub redirects: Vec<&'static str>,
}

pub static LESSON_URLS: LazyLock<BTreeMap<&str, LessonUrl>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../resources/lesson-urls.json")).expect("valid lesson URL list")
});

pub fn path(concept: &str, simulation: &str) -> String {
    let key = format!("{concept}/{simulation}");
    LESSON_URLS
        .get(key.as_str())
        .map_or_else(|| format!("/concepts/{key}"), |entry| entry.path.to_owned())
}

pub fn register(route: &mut Router) {
    for (&key, entry) in LESSON_URLS.iter() {
        let (slug, simulation) = key.split_once('/').expect("concept/simulation");
        route.get(entry.path, async move |query: Query<DraftQuery>, request: Request| {
            let concept = Concept::query().filter(Concept::slug.eq(slug)).first_or_fail().await?;
            concept_simulations::render(concept, simulation, query.0, request).await
        });
        for &old in &entry.redirects {
            let target = entry.path;
            route.get(old, async move |request: Request| {
                let url = request.full_url();
                let mut destination = match url.split_once('?') {
                    Some((_, query)) => format!("{target}?{query}"),
                    None => target.to_owned(),
                };
                if let Some(fragment) = entry.redirect_fragment {
                    destination.push('#');
                    destination.push_str(fragment);
                }
                Redirect::to(destination).permanent()
            });
        }
    }
}
