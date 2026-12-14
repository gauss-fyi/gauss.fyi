use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let page_id = db::query!(
        "SELECT p.id FROM concept_pages p
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'normal-curve' AND p.slug = 'formula'"
    )
    .scalar::<i64>()
    .await?;
    let Some(page_id) = page_id else {
        return Ok(());
    };

    db::table("content_blocks")
        .filter(
            col("concept_page_id").eq(page_id)
                & col("block_key").eq("step-2")
                & col("body").like("To draw the curve, we pick a value on the horizontal axis,%"),
        )
        .update(values! {
            body: BODY,
            slots: Json(crate::cms::extract_slots(BODY)),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const BODY: &str = r#"Many introductory courses never introduce the formula for the normal curve because it is intimidating. But in fact, there is one.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

The right-hand side of the equation has two parameters, $\mu$ and $\sigma$. In the standard normal curve, those are 0 and 1. There is also, of course, an $x$.

Below, we solve the equation for every value of $x$ from $-3$ to $3$ in increments of $0.1$, with $\mu=0$ and $\sigma=1$.

{{standardHeights}}

The shape of the normal distribution is clear here.

The heights are probability densities and depend on the values of $\mu$ and $\sigma$. They are not measures of probability. For this reason, they have no obvious interpretation. For example, with a very small $\sigma$, heights can exceed 1.

While individual densities are hard to interpret, they are not without meaning. The normal curve is a probability density function, meaning the total *area* underneath it is 1. If we take the area under any part of the curve, we get the probability mass in that interval.

For example, if we integrate the standard normal density from $-1$ to $1$, we get a familiar probability, about 68%.

$$\int_{-1}^{1}\frac{1}{\sqrt{2\pi}}\,e^{-x^2/2}\,dx \approx 68\%$$

From $-2$ to $2$, we get about 95%.

$$\int_{-2}^{2}\frac{1}{\sqrt{2\pi}}\,e^{-x^2/2}\,dx \approx 95\%$$

You can, in fact, do this calculus, but in practice software will do it for you.

{{practice}}

On the next page, we’ll start to break apart the formula to see how each part gives the normal curve its shape."#;
