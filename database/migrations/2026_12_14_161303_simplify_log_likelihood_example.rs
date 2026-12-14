use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, previous)) = db::query!(
        "SELECT b.id, b.body FROM content_blocks b
         JOIN concept_pages p ON b.concept_page_id = p.id
         JOIN concepts c ON p.concept_id = c.id
         WHERE c.slug = 'normal-curve' AND p.slug = 'formula'
           AND b.block_key = 'step-7' AND NOT b.has_draft"
    )
    .select_one_as::<(i64, String)>()
    .await? else {
        return Ok(());
    };
    let Some(intro) = previous.strip_suffix(DERIVATION) else {
        return Ok(());
    };
    let body = format!("{intro}{EXAMPLE}");
    db::table("content_blocks")
        .filter(col("id").eq(id) & col("body").eq(previous) & col("has_draft").eq(false))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const EXAMPLE: &str = r#"If you’ve done any modeling, you may have seen the phrase **log likelihood**. When working with small densities, multiplying them together can quickly make the product very, very small. Computers have trouble with very small numbers and can eventually round the product to 0.

Adding the logs of the densities gives us the log of their product. Here we’ll use the natural log. Let’s take the log of each of the three heights above and add them. (We round only for display.)

{{logSum}}

If we exponentiate the sum, we get the same likelihood we got above by multiplying the three heights.

{{exponentiate}}"#;

const DERIVATION: &str = r#"If you’ve done any modeling, you may have seen the phrase **log likelihood**. When we multiply many small densities together, the product can get so small that a computer rounds it to zero.

We can avoid this problem by taking the natural log of each density and adding the results. The sum of the logs is the log of the product.

$$\ln(a b c)=\ln a+\ln b+\ln c$$

Let’s try a mean of 0 for the same three observations, keeping the standard deviation at 1. We’ll use the full precision of the densities in our calculations and round only the results we show.

$$\begin{aligned}
L(0)&=f(0)\,f(1)\,f(2)\\[5pt]
&=\frac{1}{\sqrt{2\pi}}\cdot\frac{e^{-1/2}}{\sqrt{2\pi}}\cdot\frac{e^{-2}}{\sqrt{2\pi}}\\[5pt]
&=\frac{e^{-5/2}}{(2\pi)^{3/2}}\\[5pt]
&\approx 0.005211875
\end{aligned}$$

Now let’s take the natural log of each height. With $\mu=0$ and $\sigma=1$, we get

$$\ln f(x)=-\tfrac12\ln(2\pi)-\tfrac{x^2}{2}$$

For our three observations, the log densities are

$$\begin{aligned}
\ln f(0)&=-\tfrac12\ln(2\pi)\\
&\approx -0.91894\\[5pt]
\ln f(1)&=-\tfrac12\ln(2\pi)-\tfrac12\\
&\approx -1.41894\\[5pt]
\ln f(2)&=-\tfrac12\ln(2\pi)-2\\
&\approx -2.91894
\end{aligned}$$

Adding the three unrounded values gives us the log likelihood.

$$\begin{aligned}
\ln L(0)&=-\tfrac32\ln(2\pi)-\tfrac52\\[4pt]
&\approx -5.256816
\end{aligned}$$

Because the natural logarithm is strictly increasing, the mean that maximizes the likelihood also maximizes the log likelihood. In our example, both give us the same estimate of 1. That’s why statistical software can maximize the log likelihood to estimate model parameters."#;
