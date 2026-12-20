//! Paired comparisons for inference about a normal population mean.
use rand_distr::{ChiSquared, StandardNormal};
use statrs::distribution::{Chi, Continuous, ContinuousCDF, Normal, StudentsT};

use crate::{Error, Result, positive, rng::DrawRng};

pub fn t_cdf_grid(df: f64, xs: &[f64]) -> Result<Vec<f64>> {
    let t = StudentsT::new(0.0, 1.0, positive("df", df)?).expect("validated degrees of freedom");
    Ok(xs.iter().map(|&x| t.cdf(x)).collect())
}

pub fn chi_square_pdf_grid(df: f64, xs: &[f64]) -> Result<Vec<f64>> {
    let q = statrs::distribution::ChiSquared::new(positive("df", df)?).expect("validated degrees of freedom");
    Ok(xs.iter().map(|&x| q.pdf(x)).collect())
}

/// Probability of s/σ this low (ratio ≤ 1) or this high (ratio > 1), followed
/// by the joint probability of that event and rejection at each cutoff.
pub fn sample_sd_miss(df: u32, ratio: f64, cutoffs: &[f64]) -> Result<Vec<f64>> {
    let scale = positive("df", f64::from(df))?.sqrt();
    let boundary = scale * positive("ratio", ratio)?;
    let chi = Chi::new(u64::from(df)).expect("validated degrees of freedom");
    let normal = Normal::standard();
    let (mass, left, right) = if ratio <= 1.0 {
        (chi.cdf(boundary), 0.0, boundary)
    } else {
        (chi.sf(boundary), boundary, scale + 10.0)
    };
    let mut probabilities = vec![mass];
    // Under the null, X = sqrt(df) s/σ is independent of Z. At X = x,
    // rejection requires |Z| > cutoff x / sqrt(df).
    for &c in cutoffs {
        let cutoff = positive("cutoff", c)?;
        let joint = |x: f64| chi.pdf(x) * 2.0 * normal.sf(cutoff * x / scale);
        // Two-point Gauss quadrature over the relevant part of the chi density.
        let width = (right - left).max(0.0) / 256.0;
        let offset = width / (2.0 * 3.0_f64.sqrt());
        let rejected = (0..256)
            .map(|i| {
                let mid = left + (f64::from(i) + 0.5) * width;
                joint(mid - offset) + joint(mid + offset)
            })
            .sum::<f64>()
            * width
            / 2.0;
        probabilities.push(rejected);
    }
    Ok(probabilities)
}

/// Interleaved sample means and unbiased sample variances from N(0, 1).
/// Derive both z and t from each pair so only the denominator changes.
pub fn normal_sample_stats(n: u32, start: u32, count: u32, seed: u32) -> Result<Vec<f64>> {
    let normal = Normal::standard();
    sample_stats(n, start, count, seed, |p| normal.inverse_cdf(p))
}

/// For normal samples the standardized mean and sample variance are independent.
/// Simulate their exact joint distribution in constant time per sample, even at n = 1,000.
pub fn normal_sample_t(n: u32, start: u32, count: u32, seed: u32) -> Result<Vec<f64>> {
    let df = f64::from(n) - 1.0;
    let sum_squares = ChiSquared::new(df).map_err(|_| Error::OutOfRange {
        name: "n",
        value: n.into(),
        min: 2.0,
        max: u32::MAX.into(),
    })?;
    Ok((0..count)
        .map(|offset| {
            let mut rng = DrawRng::new(seed, start.wrapping_add(offset));
            let standardized_mean = rng.sample(&StandardNormal);
            let sample_variance = rng.sample(&sum_squares) / df;
            standardized_mean / sample_variance.sqrt()
        })
        .collect())
}

/// For normal samples Z and σ/s are independent. Keep only the two marginal
/// histograms, so a 0.001 grid never needs an array of all possible pairs.
/// Layout: number of |Z| bins, their counts, then (ratio bin index, count) pairs.
pub fn t_ratio_grid(df: u32, draws: u32, seed: u32) -> Result<Vec<f64>> {
    let df = positive("df", f64::from(df))?;
    let squares = ChiSquared::new(df).expect("validated degrees of freedom");
    let mut z = Vec::new();
    let mut ratios = vec![0u32; 5000];
    // Small df can produce very large ratios. Never allocate up to the largest index.
    let mut tail = std::collections::BTreeMap::new();
    for i in 0..draws {
        let mut rng = DrawRng::new(seed, i);
        let k = (rng.sample(&StandardNormal).abs() * 1000.0) as usize;
        if k >= z.len() {
            z.resize(k + 1, 0.0);
        }
        z[k] += 1.0;
        let bin = ((df / rng.sample(&squares)).sqrt() * 1000.0) as u64;
        if bin < ratios.len() as u64 {
            ratios[bin as usize] += 1;
        } else {
            *tail.entry(bin).or_insert(0u32) += 1;
        }
    }
    let mut grid = vec![z.len() as f64];
    grid.extend(z);
    for (i, count) in ratios.into_iter().enumerate().filter(|&(_, n)| n > 0) {
        grid.extend([i as f64, f64::from(count)]);
    }
    for (i, count) in tail {
        grid.extend([i as f64, f64::from(count)]);
    }
    Ok(grid)
}

/// Standardized group scores. Truncate symmetrically and restore unit variance
/// so scores with mean 85 and SD 5 stay below 100.
pub fn score_sample_stats(n: u32, start: u32, count: u32, seed: u32) -> Result<Vec<f64>> {
    let normal = Normal::standard();
    let bound = 2.9;
    let tail = normal.cdf(-bound);
    let mass = 1.0 - 2.0 * tail;
    let sd = (1.0 - 2.0 * bound * normal.pdf(bound) / mass).sqrt();
    sample_stats(n, start, count, seed, |p| normal.inverse_cdf(tail + p * mass) / sd)
}

fn sample_stats(n: u32, start: u32, count: u32, seed: u32, quantile: impl Fn(f64) -> f64) -> Result<Vec<f64>> {
    if n < 2 {
        return Err(Error::OutOfRange {
            name: "n",
            value: n.into(),
            min: 2.0,
            max: u32::MAX.into(),
        });
    }
    let mut out = Vec::with_capacity(2 * count as usize);
    for offset in 0..count {
        let mut rng = DrawRng::new(seed, start.wrapping_add(offset));
        let (mut mean, mut ss) = (0.0, 0.0);
        for i in 1..=n {
            let x = quantile(rng.uniform());
            let delta = x - mean;
            mean += delta / f64::from(i);
            ss += delta * (x - mean);
        }
        out.extend([mean, ss / f64::from(n - 1)]);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_abs_diff_eq;

    #[test]
    fn ratio_grid_keeps_both_marginals_including_the_sparse_tail() {
        assert!(t_ratio_grid(0, 100, 42).is_err());
        for df in [1, 4, 19, 100] {
            let grid = t_ratio_grid(df, 100_000, 42).unwrap();
            let (z, ratios) = grid[1..].split_at(grid[0] as usize);
            assert_eq!(z.iter().sum::<f64>(), 100_000.0);
            assert_eq!(ratios.chunks_exact(2).map(|pair| pair[1]).sum::<f64>(), 100_000.0);
            assert!(ratios.windows(3).step_by(2).all(|pair| pair[0] < pair[2]));
            if df == 1 {
                assert!(ratios[ratios.len() - 2] > 5000.0);
            } else if df == 19 {
                let mean = ratios
                    .chunks_exact(2)
                    .map(|pair| (pair[0] + 0.5) * pair[1])
                    .sum::<f64>()
                    / 1e8;
                assert_abs_diff_eq!(mean, 1.04176, epsilon = 0.003);
            }
        }
    }

    #[test]
    fn t_areas_match_known_cutoffs() {
        assert!(t_cdf_grid(0.0, &[1.0]).is_err());
        assert_abs_diff_eq!(t_cdf_grid(1.0, &[1.0]).unwrap()[0], 0.75, epsilon = 1e-12);
        let tails = t_cdf_grid(4.0, &[-2.7764451052, 2.7764451052]).unwrap();
        assert_abs_diff_eq!(tails[0], 0.025, epsilon = 1e-10);
        assert_abs_diff_eq!(tails[1], 0.975, epsilon = 1e-10);
    }

    #[test]
    fn sd_misses_and_rejections_use_the_same_samples() {
        assert!(sample_sd_miss(0, 0.75, &[]).is_err());
        assert!(sample_sd_miss(4, 0.0, &[]).is_err());
        assert!(sample_sd_miss(4, 0.75, &[-1.0]).is_err());
        let cutoffs = [1.96, 2.7764451052];
        let low = sample_sd_miss(4, 0.75, &cutoffs).unwrap();
        assert_abs_diff_eq!(low[0], 0.31011350686, epsilon = 1e-9);
        assert_abs_diff_eq!(low[1], 0.08822850640, epsilon = 1e-9);
        assert_eq!((low[2] * 10000.0).round(), 446.0);
        let high = sample_sd_miss(4, 1.25, &cutoffs).unwrap();
        assert_abs_diff_eq!(high[0], 0.1812398512, epsilon = 1e-9);
        assert!(high[2] < high[1] && high[1] < low[1]);
        for df in [1, 4, 5, 10, 25, 50, 100, 999] {
            let t = StudentsT::new(0.0, 1.0, f64::from(df)).unwrap();
            let cutoffs = [1.96, t.inverse_cdf(0.975)];
            let low = sample_sd_miss(df, 1.0, &cutoffs).unwrap();
            let high = sample_sd_miss(df, 1.0 + f64::EPSILON, &cutoffs).unwrap();
            assert_abs_diff_eq!(low[0] + high[0], 1.0, epsilon = 1e-9);
            assert_abs_diff_eq!(low[1] + high[1], 2.0 * t.sf(1.96), epsilon = 1e-8);
            assert_abs_diff_eq!(low[2] + high[2], 0.05, epsilon = 1e-8);
        }
    }

    #[test]
    fn sampling_is_reproducible_across_chunks() {
        assert!(normal_sample_stats(1, 0, 1, 42).is_err());
        let all = normal_sample_stats(5, 0, 20, 42).unwrap();
        assert_eq!(all.len(), 40);
        assert_eq!(normal_sample_stats(5, 8, 12, 42).unwrap(), all[16..]);
    }

    #[test]
    fn fast_normal_samples_match_the_two_sided_rates_and_replay_in_chunks() {
        assert!(normal_sample_t(1, 0, 1, 42).is_err());
        for (n, cutoff, normal_rate) in [(2, 12.7062, 0.3003), (5, 2.77645, 0.1216), (1000, 1.96234, 0.0503)] {
            let scores = normal_sample_t(n, 0, 100_000, 42).unwrap();
            assert_eq!(normal_sample_t(n, 100, 20, 42).unwrap(), scores[100..120]);
            let rejection_rate =
                |limit: f64| scores.iter().filter(|t| t.abs() > limit).count() as f64 / scores.len() as f64;
            assert_abs_diff_eq!(rejection_rate(1.96), normal_rate, epsilon = 0.005);
            assert_abs_diff_eq!(rejection_rate(cutoff), 0.05, epsilon = 0.003);
        }
    }

    #[test]
    fn score_groups_are_bounded_standardized_and_reproducible() {
        let draws = score_sample_stats(2, 0, 20_000, 42).unwrap();
        assert_eq!(score_sample_stats(2, 6, 3, 42).unwrap(), draws[12..18]);
        let mut sum = 0.0;
        let mut variance = 0.0;
        for pair in draws.as_chunks::<2>().0 {
            sum += pair[0];
            variance += pair[1];
            // For two observations we can reconstruct both from the summary.
            let delta = (pair[1] / 2.0).sqrt();
            for z in [pair[0] - delta, pair[0] + delta] {
                assert!((0.0..=100.0).contains(&(85.0 + 5.0 * z)));
            }
        }
        assert_abs_diff_eq!(sum / 20_000.0, 0.0, epsilon = 0.02);
        assert_abs_diff_eq!(variance / 20_000.0, 1.0, epsilon = 0.03);
    }

    #[test]
    fn estimating_the_sd_reduces_normal_interval_coverage() {
        let draws = normal_sample_stats(5, 0, 20_000, 42).unwrap();
        let (mut variance, mut known, mut plug_in, mut corrected) = (0.0, 0, 0, 0);
        for pair in draws.as_chunks::<2>().0 {
            variance += pair[1];
            let z = pair[0].abs() * 5.0_f64.sqrt();
            let t = z / pair[1].sqrt();
            known += i32::from(z <= 1.96);
            plug_in += i32::from(t <= 1.96);
            corrected += i32::from(t <= 2.776445);
        }
        assert_abs_diff_eq!(variance / 20_000.0, 1.0, epsilon = 0.02);
        assert_abs_diff_eq!(f64::from(known) / 20_000.0, 0.95, epsilon = 0.01);
        assert_abs_diff_eq!(f64::from(plug_in) / 20_000.0, 0.8784, epsilon = 0.01);
        assert_abs_diff_eq!(f64::from(corrected) / 20_000.0, 0.95, epsilon = 0.01);
    }
}
