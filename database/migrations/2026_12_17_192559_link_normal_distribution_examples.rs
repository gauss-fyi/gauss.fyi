use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let body = BODY;
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET body = {body}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'normal-distribution'
           AND p.slug = 'bell-curve' AND b.block_key = 'step-1' AND NOT b.has_draft
           AND (strpos(b.body, '[[ z-score formula ]]') > 0
             OR strpos(b.body, 'Together, these two numbers determine the [entire curve]') > 0)"
    )
    .update()
    .await?;
    Ok(())
}

const BODY: &str = r#"The **normal distribution** is a symmetric probability distribution where the mean, median, and mode are all equal. Its bell shape has led many to call it a “bell curve.”

It has two parameters:

* $\mu$: its mean, which determines the curve’s center.
* $\sigma$: its [standard deviation](/concepts/standard-deviation/spread), which determines the curve’s width, or spread.

The normal curve with a mean of 0 and a standard deviation of 1 is called the standard normal curve. The values along its horizontal axis are [z-scores](/concepts/normal-distribution/formula#distance-from-the-mean).

The total [area under the normal curve](/concepts/normal-distribution/formula#height-and-probability) is 1.

### The curve

Edit the mean and standard deviation below to see the normal curve change shape. Click and drag to see how much area, or probability mass, there is between two points on the curve.

{{curve}}

For any normal distribution, regardless of its mean or standard deviation, about 68% of values fall within one standard deviation of the mean, 95% within two, and 99.7% within three.

### How do I convert a value on a normal curve to a z-score?

Just subtract the mean from the value $x$ and divide by the standard deviation.

$$z=\frac{x-\mu}{\sigma}$$

You can convert any normal distribution to the standard normal distribution this way.

### Where does the normal distribution show up in statistics?

The [sampling distribution](/concepts/sampling-distribution/sample-means) of the mean describes how the sample mean varies across all possible samples of the same size from a population. As the sample size grows, this distribution [often looks more and more like the normal curve](/concepts/sampling-distribution/sample-means#normal-approximation).

### Where does the normal distribution show up in nature?

When many small, independent effects add up, we often get something close to a normal distribution. For example:

* [Human height](/concepts/normal-distributions-in-nature/genetics#two-copies) reflects the combined effects of many genes and environmental factors. Researchers have identified about 12,000 genetic variants linked to height [@yengo2022].
* [Measurement errors](/concepts/normal-distributions-in-nature/measurement#watch-errors-accumulate) can follow an approximately normal distribution when many small, independent sources of error contribute to each measurement.
* Think of [a drop of ink spreading through water](/concepts/normal-distributions-in-nature/diffusion#watch-particles-spread). As particles get bumped in random directions, their positions along any one axis spread out in a bell shape around their starting point [@einstein1905].

### What is the formula for the normal distribution?

The formula gives us the height of the curve at any value of $x$.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

[See what each part of the formula does.](/concepts/normal-distribution/formula)"#;
