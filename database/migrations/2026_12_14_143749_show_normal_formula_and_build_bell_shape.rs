use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'normal-curve' AND p.slug = 'formula'"
    )
    .scalar::<i64>()
    .await? else {
        return Ok(());
    };

    // Steps 2 and 3 already introduce the full formula in their opening paragraphs.
    let reference = format!("{FORMULA}\n\n");
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks SET body = {reference} || body, updated_at = {now}
         WHERE concept_page_id = {page_id} AND has_draft = false
           AND block_key IN ('step-1', 'step-5', 'step-6', 'step-7')
           AND body NOT LIKE '%$$f(x)=%'"
    )
    .update()
    .await?;

    let body = format!("{reference}{BELL_SHAPE}");
    db::table("content_blocks")
        .filter(
            col("concept_page_id").eq(page_id)
                & col("block_key").eq("step-4")
                & col("has_draft").eq(false)
                & col("body").eq(ORIGINAL),
        )
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            updated_at: now,
        })
        .await?;
    Ok(())
}

const FORMULA: &str = r#"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$"#;

const BELL_SHAPE: &str = r#"On the last page, we made the connection between the z-score and the formula for the normal curve. A z-score, $z$, tells us how many standard deviations above or below the mean $x$ is.

$$z=\frac{x-\mu}{\sigma}$$

If we square the z-score, we square both the numerator and the denominator.

$$z^2=\left(\frac{x-\mu}{\sigma}\right)^2=\frac{(x-\mu)^2}{\sigma^2}$$

Look back at the exponent in the normal equation. We have the squared z-score, divided by 2, with a minus sign in front.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}$$

Now, $-z^2/2$ may not look like much, but look what happens when we plot it.

{{shape}}

Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider.

### What happens when we exponentiate it?

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center, the exponent becomes more negative and the height approaches zero.

If we substitute $(x-\mu)/\sigma$ for $z$, we get the exponential part of the normal formula.

$$e^{-z^2/2}=e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

Below, we plot $e^{-z^2/2}$ for every value of $z$ from $-3$ to $3$ in increments of $0.1$.

{{bellHeights}}

Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2, the standard deviation would be about 0.71.

### What’s the area under this curve?

Earlier, we showed that integrating the standard normal curve from $-2$ to $2$ gives us a familiar probability, about 0.95. What if we integrate the curve above from $-2$ to $2$?

$$\int_{-2}^{2}e^{-z^2/2}\,dz\approx 2.393$$

The result is greater than 1. We haven’t yet scaled the function so that the total area under the curve is 1, as required for a probability density function. We’ll demonstrate how to do this on the next page."#;

const ORIGINAL: &str = r#"If we square the z-score, we square both the numerator and the denominator.

$$z^2=\left(\frac{x-\mu}{\sigma}\right)^2=\frac{(x-\mu)^2}{\sigma^2}$$

Look back at the exponent in the normal equation. We have the squared z-score, divided by 2, with a minus sign in front.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}$$

What does each of these operations do to the shape of the curve?

Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider. Except at $z=0$, every height is now negative. A probability density can’t be negative.

{{shape}}

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center the exponent becomes more negative and the height approaches zero.

Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2 the standard deviation would be about 0.71."#;
