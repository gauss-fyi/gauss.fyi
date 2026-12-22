//! Density, cumulative probability, and simulated draws for the one-page distribution lessons.

use rand_distr as samples;
use statrs::distribution::{Beta, Cauchy, ChiSquared, Continuous, ContinuousCDF, Gamma, Weibull};
use statrs::statistics::Distribution;

use crate::{Error, Result, finite, positive, rng::DrawRng};

pub enum Model {
    Beta(Beta),
    Cauchy(Cauchy),
    Gamma(Gamma),
    ChiSquare(ChiSquared),
    Weibull(Weibull),
}

impl Model {
    pub fn beta(alpha: f64, beta: f64) -> Result<Self> {
        Ok(Self::Beta(
            Beta::new(positive("alpha", alpha)?, positive("beta", beta)?).expect("positive shapes"),
        ))
    }

    pub fn cauchy(location: f64, scale: f64) -> Result<Self> {
        Ok(Self::Cauchy(
            Cauchy::new(finite("location", location)?, positive("scale", scale)?)
                .expect("finite location and positive scale"),
        ))
    }

    pub fn gamma(shape: f64, scale: f64) -> Result<Self> {
        // The lesson and rand_distr use a scale. statrs takes its reciprocal, the rate.
        let rate = finite("rate", positive("scale", scale)?.recip())?;
        Ok(Self::Gamma(
            Gamma::new(positive("shape", shape)?, rate).expect("positive shape and rate"),
        ))
    }

    pub fn chi_square(df: f64) -> Result<Self> {
        ChiSquared::new(positive("degrees of freedom", df)?)
            .map(Self::ChiSquare)
            .map_err(|_| Error::NotEstimable {
                reason: "half the degrees of freedom must be positive",
            })
    }

    pub fn weibull(shape: f64, scale: f64) -> Result<Self> {
        Ok(Self::Weibull(
            Weibull::new(positive("shape", shape)?, positive("scale", scale)?).expect("positive shape and scale"),
        ))
    }

    /// Mean and variance (NaN when undefined) followed by (density, cumulative probability) pairs.
    pub fn grid(&self, xs: &[f64]) -> Vec<f64> {
        match self {
            Self::Beta(d) => evaluate(d, xs),
            Self::Cauchy(d) => evaluate(d, xs),
            Self::Gamma(d) => evaluate(d, xs),
            Self::ChiSquare(d) => evaluate(d, xs),
            Self::Weibull(d) => evaluate(d, xs),
        }
    }

    pub fn draws(&self, seed: u32, count: u32) -> Vec<f64> {
        match self {
            Self::Beta(d) => sample(samples::Beta::new(d.shape_a(), d.shape_b()).unwrap(), seed, count),
            Self::Cauchy(d) => sample(samples::Cauchy::new(d.location(), d.scale()).unwrap(), seed, count),
            Self::Gamma(d) => sample(samples::Gamma::new(d.shape(), d.rate().recip()).unwrap(), seed, count),
            Self::ChiSquare(d) => sample(samples::ChiSquared::new(d.freedom()).unwrap(), seed, count),
            Self::Weibull(d) => sample(samples::Weibull::new(d.scale(), d.shape()).unwrap(), seed, count),
        }
    }
}

fn evaluate(d: &(impl Continuous<f64, f64> + ContinuousCDF<f64, f64> + Distribution<f64>), xs: &[f64]) -> Vec<f64> {
    let mut values = Vec::with_capacity(2 + 2 * xs.len());
    values.extend([d.mean().unwrap_or(f64::NAN), d.variance().unwrap_or(f64::NAN)]);
    values.extend(xs.iter().flat_map(|&x| [d.pdf(x), d.cdf(x)]));
    values
}

fn sample(d: impl samples::Distribution<f64>, seed: u32, count: u32) -> Vec<f64> {
    (0..count).map(|i| DrawRng::new(seed, i).sample(&d)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_relative_eq;

    #[test]
    fn beta_includes_both_endpoints_and_a_singular_density() {
        let grid = Model::beta(0.5, 0.5).unwrap().grid(&[0., 0.5, 1.]);
        assert_eq!(grid[2], f64::INFINITY);
        assert_eq!(grid[3], 0.);
        assert_relative_eq!(grid[4], 2. / std::f64::consts::PI, epsilon = 1e-12);
        assert_relative_eq!(grid[5], 0.5, epsilon = 1e-12);
        assert_eq!(grid[6], f64::INFINITY);
        assert_eq!(grid[7], 1.);
    }

    #[test]
    fn gamma_shape_one_and_weibull_shape_one_are_exponential_with_the_given_scale() {
        for model in [Model::gamma(1., 4.).unwrap(), Model::weibull(1., 4.).unwrap()] {
            let grid = model.grid(&[0., 4.]);
            let expected = [4., 16., 0.25, 0., (-1f64).exp() / 4., 1. - (-1f64).exp()];
            for (value, reference) in grid.iter().zip(expected) {
                assert_relative_eq!(*value, reference, epsilon = 1e-12);
            }
        }
    }

    #[test]
    fn chi_square_is_gamma_with_half_the_degrees_of_freedom_and_scale_two() {
        let xs = [0., 1., 3., 5.];
        assert_eq!(
            Model::chi_square(3.).unwrap().grid(&xs),
            Model::gamma(1.5, 2.).unwrap().grid(&xs)
        );
    }

    #[test]
    fn draws_reproduce_the_expected_probability_and_moments() {
        for model in [
            Model::beta(2., 4.).unwrap(),
            Model::gamma(3., 2.).unwrap(),
            Model::chi_square(1.).unwrap(),
            Model::weibull(1.5, 4.).unwrap(),
        ] {
            let mean = model.grid(&[])[0];
            let expected = model.grid(&[mean]);
            let draws = model.draws(42, 40_000);
            assert_eq!(&draws[..10], model.draws(42, 10));
            let n = draws.len() as f64;
            let below = draws.iter().filter(|&&x| x <= mean).count() as f64;
            let variance = draws.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / n;
            assert_relative_eq!(draws.iter().sum::<f64>() / n, mean, max_relative = 0.03);
            assert_relative_eq!(variance, expected[1], max_relative = 0.06);
            assert_relative_eq!(below / n, expected[3], epsilon = 0.01);
        }
    }

    #[test]
    fn cauchy_quartiles_and_draws_follow_location_and_scale() {
        let model = Model::cauchy(-2., 3.).unwrap();
        let grid = model.grid(&[-5., -2., 1.]);
        assert!(grid[0].is_nan() && grid[1].is_nan());
        assert_relative_eq!(grid[4], 1. / (3. * std::f64::consts::PI), epsilon = 1e-12);
        let draws = model.draws(23, 40_000);
        for (i, x) in [-5., -2., 1.].into_iter().enumerate() {
            let probability = (i + 1) as f64 / 4.;
            assert_relative_eq!(grid[3 + 2 * i], probability, epsilon = 1e-12);
            let observed = draws.iter().filter(|&&value| value <= x).count() as f64 / draws.len() as f64;
            assert_relative_eq!(observed, probability, epsilon = 0.01);
        }
        assert!(Model::cauchy(f64::NAN, 1.).is_err());
    }

    #[test]
    fn parameters_must_be_positive_and_finite() {
        assert!(Model::chi_square(f64::from_bits(1)).is_err());
        for invalid in [0., -1., f64::INFINITY, f64::NAN] {
            assert!(Model::beta(invalid, 2.).is_err());
            assert!(Model::cauchy(0., invalid).is_err());
            assert!(Model::gamma(2., invalid).is_err());
            assert!(Model::chi_square(invalid).is_err());
            assert!(Model::weibull(invalid, 2.).is_err());
        }
    }
}
