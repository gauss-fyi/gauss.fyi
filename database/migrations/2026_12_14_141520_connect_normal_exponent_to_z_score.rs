use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    // Leave independently edited lessons alone. The live graph keeps its existing slot.
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = {BODY}, updated_at = {now}
         WHERE block_key = 'step-3' AND body = {ORIGINAL} AND has_draft = false
           AND concept_page_id IN (
             SELECT p.id FROM concept_pages p
             JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
         )"
    )
    .update()
    .await?;
    Ok(())
}

const BODY: &str = r#"Here is the whole normal equation again.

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

const ORIGINAL: &str = r#"Here is the whole normal equation again.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

This part of the exponent should look familiar.

$$(x-\mu)^2$$

When we calculate residuals in a sample, we subtract the sample mean $\bar{x}$ from each value $x$. Here we subtract the population mean $\mu$ instead.

We also square the difference, just as we do when we calculate a standard deviation. A value 2 above the mean gives us $2^2=4$. A value 2 below the mean gives us $(-2)^2=4$. That’s why two points equally far from the mean have the same height on the curve.

You may also notice that we divide by $2\sigma^2$. Let’s write the $2$ separately so we can see what we’re dividing by.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{1}{2}\,\frac{(x-\mu)^2}{\sigma^2}$$

Since both the numerator and the denominator are squared, we can divide first and then square the result.

$$-\frac{1}{2}\,\frac{(x-\mu)^2}{\sigma^2}=-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2$$

The key thing to see here is that the formula measures how far $x$ is from the mean in standard deviations. That’s what dividing $x-\mu$ by $\sigma$ does.

:::details A little refresher on z-scores

We call the quantity in parentheses a **z-score**. It tells us how many standard deviations above or below the mean $x$ is.

$$z=\frac{x-\mu}{\sigma}$$

Suppose $x$ is 2 above the mean. If $\sigma=1$, we’re two standard deviations above the mean. If $\sigma=2$, we’re only one standard deviation above it.

{{distance}}

A point one standard deviation below the mean has a z-score of $-1$. A point one standard deviation above it has a z-score of $1$. When we square those numbers, we get 1 in both cases.

We can now write the exponent in terms of $z$.

$$-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2=-\frac{z^2}{2}$$

:::

On the next page, we’ll call the quantity in parentheses $z$ and see how the rest of the formula gives the normal curve its bell shape."#;
