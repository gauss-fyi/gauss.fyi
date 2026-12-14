use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (key, before, after) in [
        ("step-3", ORIGINAL_DISTANCE, DISTANCE),
        ("step-4", ORIGINAL_SHAPE, SHAPE),
    ] {
        db::query!(
            "UPDATE content_blocks
             SET body = {after}, updated_at = {now}
             WHERE block_key = {key} AND body = {before} AND has_draft = false
               AND concept_page_id IN (
                 SELECT p.id FROM concept_pages p
                 JOIN concepts c ON c.id = p.concept_id
                 WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
             )"
        )
        .update()
        .await?;
    }
    Ok(())
}

const DISTANCE: &str = r#"Here is the whole normal equation again.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

This part of the exponent should look familiar.

$$(x-\mu)^2$$

When we calculate residuals in a sample, we subtract the sample mean $\bar{x}$ from each value $x$. Here we subtract the population mean $\mu$ instead.

We also square the difference, just as we do when we calculate a standard deviation. This explains the normal curve’s symmetry. Two points equally far from the mean, say 2 below it and 2 above it, have the same height on the curve.

You may also notice that we divide by $2\sigma^2$. This resembles how we calculate a z-score. We take $x-\mu$ and divide it by the standard deviation $\sigma$.

$$z=\frac{x-\mu}{\sigma}$$

In the normal equation, however, we square $\sigma$ and then multiply by 2. We’ll explain why on the next page.

:::details A refresher on z-scores

A z-score tells us how many standard deviations above or below the mean $x$ is.

Suppose $x$ is 2 above the mean. If $\sigma=1$, we’re two standard deviations above the mean. If $\sigma=2$, we’re only one standard deviation above it.

{{distance}}

A point one standard deviation below the mean has a z-score of $-1$. A point one standard deviation above it has a z-score of $1$. When we square those numbers, we get 1 in both cases.

:::"#;

const SHAPE: &str = r#"If we square the z-score, we square both the numerator and the denominator.

$$z^2=\left(\frac{x-\mu}{\sigma}\right)^2=\frac{(x-\mu)^2}{\sigma^2}$$

Look back at the exponent in the normal equation. We have the squared z-score, divided by 2, with a minus sign in front.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}$$

What does each of these operations do to the shape of the curve?

Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider. Except at $z=0$, every height is now negative. A probability density can’t be negative.

{{shape}}

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center the exponent becomes more negative and the height approaches zero.

Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2 the standard deviation would be about 0.71."#;

const ORIGINAL_DISTANCE: &str = r#"Here is the whole normal equation again.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

This part of the exponent should look familiar.

$$(x-\mu)^2$$

When we calculate residuals in a sample, we subtract the sample mean $\bar{x}$ from each value $x$. Here we subtract the population mean $\mu$ instead.

We also square the difference, just as we do when we calculate a standard deviation. This explains the normal curve’s symmetry. Two points equally far from the mean, say 2 below it and 2 above it, have the same height on the curve.

You may also notice that we divide by $2\sigma^2$. To see why $\sigma$ is squared, think about how we calculate a **z-score**.

We take the same difference we started with, $x-\mu$, and divide it by the standard deviation $\sigma$.

$$z=\frac{x-\mu}{\sigma}$$

When we square the z-score, we square both the numerator and the denominator.

$$z^2=\left(\frac{x-\mu}{\sigma}\right)^2=\frac{(x-\mu)^2}{\sigma^2}$$

Look back at the exponent in the normal equation. We have the squared z-score, divided by 2, with a minus sign in front.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}$$

:::details A little refresher on z-scores

A z-score tells us how many standard deviations above or below the mean $x$ is.

Suppose $x$ is 2 above the mean. If $\sigma=1$, we’re two standard deviations above the mean. If $\sigma=2$, we’re only one standard deviation above it.

{{distance}}

A point one standard deviation below the mean has a z-score of $-1$. A point one standard deviation above it has a z-score of $1$. When we square those numbers, we get 1 in both cases.

:::

On the next page, we’ll see how the rest of the formula gives the normal curve its bell shape."#;

const ORIGINAL_SHAPE: &str = r#"Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider. Except at $z=0$, every height is now negative. A probability density can’t be negative.

{{shape}}

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center the exponent becomes more negative and the height approaches zero.

Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2 the standard deviation would be about 0.71."#;
