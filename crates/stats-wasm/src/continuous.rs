use stats_core::continuous::Model;
use wasm_bindgen::prelude::*;

fn model(kind: &str, first: f64, second: f64) -> Result<Model, JsError> {
    Ok(match kind {
        "beta" => Model::beta(first, second)?,
        "cauchy" => Model::cauchy(first, second)?,
        "gamma" => Model::gamma(first, second)?,
        "chi-square" => Model::chi_square(first)?,
        "weibull" => Model::weibull(first, second)?,
        _ => return Err(JsError::new("Unknown continuous distribution")),
    })
}

/// Mean, variance, then density and CDF at each x, in pairs.
#[wasm_bindgen]
pub fn continuous_grid(kind: &str, first: f64, second: f64, xs: &[f64]) -> Result<Vec<f64>, JsError> {
    Ok(model(kind, first, second)?.grid(xs))
}

/// One batch of 1,000 independent observations.
#[wasm_bindgen]
pub fn continuous_draws(kind: &str, first: f64, second: f64, seed: u32) -> Result<Vec<f64>, JsError> {
    Ok(model(kind, first, second)?.draws(seed, 1_000))
}
