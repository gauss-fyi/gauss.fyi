# From conditional means to Bayesian regression

Planning notes, December 20, 2026. Working questions for short, simulation-led lessons. The regression and Bayes’ rule drafts are still unpublished.

## What comes first

- Keep the CLT brief. Link to the [sampling distribution example](https://gauss.fyi/concepts/sampling-distribution/sample-means#normal-approximation). Use one skewed population. Vary the sample size and the number of simulations separately. State the classical assumptions of independent, identically distributed observations with finite, nonzero variance. Show the standardized means approaching a standard normal distribution.
- Split the homepage into Descriptive Statistics, Foundational Frequentist Statistics, and Probability Distributions. Put sampling distributions, CLT, degrees of freedom, confidence intervals, p-values, and “Why do we use Student’s t?” under frequentist statistics. Put the normal and t introductions in distributions.
- Link the density and CDF figures on the normal and t pages. Drag one cutoff. The area to its left on the density plot equals the height of the CDF there. Reuse this design for one-page distribution explainers with a motivating question, parameters, simulated draws, moments where defined, and an optional formula.
- Discrete candidates include Bernoulli, binomial, geometric, Poisson, negative binomial, and hypergeometric. Show the CDF stepping up by the probability at each value. Continuous candidates include uniform, exponential, beta, gamma, chi-square, Weibull, log-normal, and F alongside normal and t. Binomial and beta will be useful for the first likelihood example. The rest can grow alongside regression.

## First regression lesson to build

**What is the conditional mean of Y given X?** Fix weight at 45 kg. Draw one adult’s height, then many heights at that same weight. Mark the average. Change the weight and repeat, leaving the previous averages in place. Let readers predict where the next average will fall. Reveal the population conditional mean function and switch between a straight line and a curve.

Use the simulation to hold weight exactly fixed. The existing Howell data view groups nearby weights in a band. Show it afterward so readers can see how we approximate a conditional mean with real data. Keep the average height at 45 kg distinct from the height of the next person who weighs 45 kg.

### Split up the current ten-step regression draft

| Short question | What the reader does | Existing steps to reuse |
| --- | --- | --- |
| What is a conditional mean? | Hold X fixed, draw Y repeatedly, and collect means. | One weight, Every weight |
| What is a regression line? | Change the intercept and slope. Read the predicted mean at two weights. | The model, Change the model |
| How does ordinary least squares fit a line? | Drag a candidate line, watch the sum of squared residuals change, then reveal the minimum. | Fit a line, Residuals |
| What changes from sample to sample? | Keep the population line fixed. Refit, collect slopes, and compare their SD with the estimated SE. | Sampling variation |
| What does it mean to hold another predictor fixed? | Compare predictions at the same weight and then within each group. | A second predictor, The linear predictor |

Start with a single predictor. Introduce the noise separately so the first line readers see does not imply that a regression line requires normal errors. Show the true error and fitted residual for the same point.

## One question per assumption

Keep the same simulated population and show one change at a time. First inspect a single sample. Then repeat the experiment and ask which quantity changed. Show the true slope, mean fitted slope, and interval coverage only when relevant. Use the same underlying draws on each side of a comparison.

| Question | Simulation and payoff |
| --- | --- |
| What if the conditional mean is curved? | Add curvature and fit a straight line. Compare mean predictions with the truth at low, middle, and high X. A good least-squares line can miss the conditional mean. |
| What does it mean for the error to have mean zero given X? | Simulate a second predictor that affects Y. Correlate it with X and leave it out of the fit. Compare the fitted slope with the slope in the full generating model, then include the predictor. Identify which slope we want before calling the difference bias. |
| What does it mean for errors to be normally distributed? | Hold X fixed. Compare normal and skewed errors with the same mean and variance. Check small-sample t interval coverage as sample size changes. |
| What happens when the variance of the errors depends on X? | Start with the existing spread control. Compare the empirical SD of fitted slopes with conventional and heteroskedasticity-robust SEs. The slope can still be centered on the truth. |
| What happens when regression errors are correlated? | Give observations within a school a shared random intercept and use a school-level predictor. Compare adding students to each school with adding independent schools. Compare ordinary and cluster-robust SEs with enough schools. This leads into multilevel models. |

A useful reveal for the second question is that OLS residuals are orthogonal to the included predictors even when we omitted an important variable. The simulation lets us see the unobserved errors too. Zero correlation with X alone is weaker than a zero conditional mean.

## A workflow shared by OLS and Bayesian regression

Give these four questions their own short series. Reuse the same example in both tracks. Introduce each term when the reader needs it.

1. **What is an estimand?** Choose the difference in mean height between adults weighing 50 and 45 kg in the same group. Under the straight-line model this is five times the slope. Keep the question descriptive.
2. **What is a generative model?** Set the population line and error distribution. Simulate a data set, then hide the settings.
3. **What is an estimator?** Fit the line and multiply its slope by five. Distinguish the rule from the estimate it returns for this sample.
4. **How do we test an estimator?** Reveal the truth. Repeat with new samples and measure bias and RMSE. If the method reports intervals, check their coverage and width separately. Then repeat under a different data-generating process.

## Bayesian regression and workflow

- **What is a likelihood?** Start with 7 successes in 10 trials. Freeze the observations and change the proposed success probability. Return to the regression data, hold the intercept and error SD fixed, and vary the slope. Under independent normal errors with constant variance, the least-squares slope for that intercept also maximizes the likelihood.
- **What is grid approximation?** Use the same binomial example. Multiply likelihood by prior density on an equally spaced grid, normalize, and compare with the beta posterior. Refine the grid.
- **What is Bayesian linear regression?** Return to the exact sample used for OLS. Put a prior on the slope. Use a one-dimensional grid first, explicitly fixing the intercept and error SD. Then allow all three parameters to vary. Draw lines from the joint posterior and calculate the same five-kilogram contrast for every draw.
- **What do we expect before observing the data?** Draw parameters from the prior and simulate heights. Check what the proposed priors imply on the measurement scale.
- **Can the fitted model reproduce the data?** Draw replicated data sets from the posterior predictive distribution. Bring back the fan-shaped spread from the OLS example. Compare the spread at low and high weights in observed and replicated data.
- **How do we know the computation worked?** Start with a posterior we can calculate. Use it to check sampling algorithms. Keep computational checks distinct from whether the model fits the data and whether it answers the original question.

### A separate route through computation

Readers can get to Bayesian regression before learning every sampler. Use one posterior with a known answer for the grid and Metropolis examples. Decide later whether an HMC demonstration adds enough to warrant a separate lesson.

1. **What is Metropolis sampling?** Step through proposals, rejections, and repeated states. Change proposal width and compare the chain histogram with the known posterior.
2. **What is Hamiltonian Monte Carlo?** Show how momentum and gradients move a proposal around the joint posterior. Compare paths with a random walk. Show the acceptance step.
3. **How many useful draws do we have?** Compare several chains, autocorrelation, effective sample size, and Monte Carlo standard error for the same posterior mean. Revisit the distinction between more observations and more computation.

## Repurpose the Academic.page drafts for gauss.fyi

Keep the Academic.page posts unpublished. Adapt their worked examples into short, interactive lessons here. The drafts follow family SES and adult SES through a single regression. For gauss.fyi, try the same sequence with one simulated sample of 50 people from the height and weight lesson. Keep the sample on screen as the reader changes methods.

- **Likelihood.** Click one person. Show where the proposed line puts their mean height and read the density at their observed height. Add everyone else’s log densities. With the error SD fixed, drag the line and watch the log likelihood rise as the sum of squared residuals falls. Reveal the OLS line at the maximum.
- **Priors.** Compare two proposed sets of priors. Draw lines first, then individuals around each line. Ask which simulated heights seem plausible. Fit to data with known parameters and check how much the answer changes with the priors.
- **Computation.** Follow one proposed intercept, slope, and error SD from the likelihood calculation into a grid cell. Use that same point to start Metropolis. Let the reader make two moves by hand, then show twenty steps, including the repeated states.

Keep the binomial example as a quick way to check the grid against a known posterior. Save the SES example for a later question about what we can infer from an observed association.

### Rust work as each lesson needs it

Keep the calculations in [stats-core](../../crates/stats-core/src/lib.rs) and expose them to the browser through [stats-wasm](../../crates/stats-wasm/src/lib.rs). Use the worked examples in the drafts to check numerical results.

1. **Conditional means.** The current regression simulator draws a new X for each observation. Add a way to draw many outcomes at one fixed X using the existing `mean_at`, `sd_at`, and seeded generator. Reuse the existing OLS fit.
2. **Likelihood.** Calculate each observation’s normal log density and sum the contributions. Check that the fitted OLS line maximizes the total at fixed residual SD. Let the reader inspect the contribution of any point.
3. **Bayesian regression.** Add log prior densities to the same log likelihood. Use that calculation for both the grid and Metropolis. With a normal slope prior and fixed intercept and residual SD, check both against the analytic normal posterior for the slope.
4. **Optional HMC demo.** Use the existing crates. Fit just the intercept and slope with normal priors and a fixed residual SD. Precompute the sums needed for the Gaussian log likelihood once per data set. Write out the two gradients and check them numerically. Show one leapfrog trajectory and the acceptance decision. Compare with Metropolis on this same posterior and check both against its known mean and covariance. Add another model only when a lesson needs it.

### Multilevel models, measurement, and item response theory

Start each lesson with simulated data and a known answer. Let readers change one feature of the data and predict what will happen to the estimate and its uncertainty.

- **What is partial pooling?** Simulate students in schools. Give two schools the same observed mean but different enrollments. Hold the overall mean and both variance components fixed. Show the exact posterior mean for each school alongside its raw mean. Change enrollment and the between-school SD. This first example needs no sampler.
- **How do we estimate the variation between schools?** Let the model learn the overall mean and both SDs. Start with varying intercepts. Try a non-centered model with each school effect written as the between-school SD times a standard normal draw. Compare with the centered version as information per school changes. Save varying slopes and their correlation with intercepts for later.
- **How can we measure something we cannot observe directly?** Simulate one latent trait and several noisy continuous indicators. Fix the trait’s mean and variance and anchor its direction with one positive loading. Add an indicator or change its noise and watch one person’s estimated trait and uncertainty change.
- **What is item response theory?** Start with a Rasch model. Fix item difficulties and plot the likelihood for one person’s ability as responses come in. A one-dimensional grid suffices. Then estimate abilities and difficulties jointly, fixing the ability distribution to set the scale. Add item discrimination later.

**How far to take HMC.** Reuse one Rust implementation of momentum draws, leapfrog steps, and the acceptance decision. Each model supplies its log posterior and gradient in unconstrained coordinates. Include the change of variables for SDs with priors on the original scale. Start with hand-coded gradients and revisit automatic differentiation if model variants multiply.

Before offering live fits, compare with reference fits from Stan across the slider ranges, including sparse groups and near-zero between-school variation. Check multiple chains, divergences, effective sample sizes, and browser runtime. Use precomputed draws for slow examples. Keep the first implementation limited to the models the lessons need.

Implementation references include Stan’s [hierarchical parameterizations](https://mc-stan.org/docs/stan-users-guide/efficiency-tuning.html), [item response models](https://mc-stan.org/docs/stan-users-guide/regression.html), and [HMC tuning](https://mc-stan.org/docs/reference-manual/mcmc.html).

## Pickup notes

- [Regression walkthrough](../../resources/js/components/concept/RegressionWalkthrough.tsx), [saved state and steps](../../resources/js/lib/regression.ts), [simulation and OLS](../../crates/stats-core/src/regression.rs). The engine already supports a single predictor, an optional group, repeated seeded samples, and changing error spread. Preserve shared links when splitting the draft.
- [Bayes’ rule draft](../../resources/js/components/concept/BayesWalkthrough.tsx) already introduces priors, likelihoods for two hypotheses, updating, and odds. Link from there to the likelihood as a function of a continuous parameter.
- [Interaction effects](../plans/interaction-effects.md) follow the second predictor lesson. Save partial pooling for the grouped-data example.
- Start with the conditional mean simulation. Then decide how much of the Howell example to keep and whether workflow needs its own homepage section.
