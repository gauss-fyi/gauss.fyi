use laravel::db::{self, Transaction};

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

    let now = laravel::now();
    let previous = format!("{FORMULA}\n\n{ORIGINAL_PIECES}");
    let pieces = format!("{FORMULA}\n\n{PIECES}");
    db::query!(
        "UPDATE content_blocks SET body = {pieces}, updated_at = {now}
         WHERE concept_page_id = {page_id} AND block_key = 'step-6'
           AND NOT has_draft AND body = {previous}"
    )
    .update()
    .await?;

    let original = format!("{FORMULA}\n\n{ORIGINAL_LIKELIHOOD}");
    let edited = format!("{FORMULA}\n\n{EDITED_LIKELIHOOD}");
    let revised = format!("{FORMULA}\n\n{LIKELIHOOD}");
    db::query!(
        "UPDATE content_blocks
         SET body = {revised}, updated_at = {now},
             label = CASE WHEN label = 'Likelihood' THEN 'Likelihood connection' ELSE label END
         WHERE concept_page_id = {page_id} AND block_key = 'step-7'
           AND NOT has_draft AND replace(body, E' \\n', E'\\n') IN ({original}, {edited})"
    )
    .update()
    .await?;
    Ok(())
}

const FORMULA: &str = r#"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$"#;

const ORIGINAL_PIECES: &str = r#"We use the mean to center the curve and the standard deviation to set its width. The exponential gives us the bell shape. The factor in front makes the total area equal to 1.

{{pieces}}

Leave out one part of the formula at a time to see how the center, width, and area change."#;

const PIECES: &str = r#"We use the mean to center the curve and the standard deviation to set its width. The exponential gives us the bell shape. The factor in front makes the total area equal to 1.

Below, you can see how various parts of the formula work by allowing you to set a standard deviation value and leave out one part of the formula at a time. You can then see how the center, width, and area of the curve change.

{{pieces}}"#;

const ORIGINAL_LIKELIHOOD: &str = r#"When we know the mean, we can calculate the height at any value of $x$. When we’ve observed $x$ and the mean is unknown, we can use the same formula to estimate the mean.

Let’s hold our observation and the standard deviation constant. We can try different means and compare the heights of the resulting curves at our observation. As a function of the mean, that same height is the **likelihood**.

{{one}}

With one observation we get the greatest height when we put the peak right at that observation. With several observations we have to consider them all.

### Maximum likelihood

Let’s use three independent observations, 0, 1, and 2, from the same normal distribution. We know the standard deviation is 1. For each mean we try, we calculate three heights and multiply them to get the likelihood.

{{many}}

The mean that gives us the largest product is the **maximum likelihood estimate**. Here it’s 1, the sample mean. Moving the mean toward either end increases the height at that end, but the product gets smaller."#;

const EDITED_LIKELIHOOD: &str = r#"When we know the mean, we can calculate the height (density) of the normal curve for any value of $x$.

What if we have observed some value $x$, but the mean is unknown?

We can use the likelihood to estimate it. The **likelihood** is the density height that corresponds to any value of $x$ for some function, here the normal curve.

We can choose a best estimate for the mean by figuring out which value makes the data *most probable.* (Here, the data include just one value.) The largest density value will correspond to the most probable mean.

To illustrate, let’s hold our one observation point and the standard deviation constant. We can then try different means and compare the heights of the resulting curves at our observation.

{{one}}

With one observation we get the greatest height when we put the peak right at that observation. With several observations we have to consider them all.

If you have ever seen the phrase "maximum likelihood estimation," this is the most basic example of it. All forms of likelihood maximization do exactly this: find the parameter (or set of parameters, for example, when estimating models) that make the data most probable.

### Maximum likelihood example

Above, we used only a single observation. Let's expand this out to a N of 3 with three independent observations: 0, 1, and 2, from the same normal distribution. We know the standard deviation is 1.

For each mean we try, we calculate three heights and multiply them to get the likelihood.

{{many}}

The mean that gives us the largest product is the **maximum likelihood estimate**. Here it’s 1, the sample mean. Moving the mean toward either end increases the height at that specific point, but the product gets smaller.

### Log likelihood

If you've done any modeling, you may have seen the phrase log likelihood. When working with probabilities, multiplying them together quickly makes the values very, very small. Computers have trouble with small decimals, eventually rounding them to 0.

However, adding logged values is the same as multiplying them. Here we will use the natural log. For example:

$$log(0.3989)+log(0.2420)+log(0.0540) = $$"#;

const LIKELIHOOD: &str = r#"When we know the mean and standard deviation, we can calculate the height (density) of the normal curve for any value of $x$.

What if we have observed some value $x$, but the mean is unknown?

We can use the likelihood to estimate it. For a single observation, the **likelihood** is the height of the density curve at our observed value of $x$, considered as a function of the unknown mean.

To illustrate, let’s hold our observation and the standard deviation constant. We can then try different means and compare the heights of the resulting curves at our observation.

{{one}}

The mean that gives us the greatest height at our observed value is our **maximum likelihood estimate**. With one observation, we get the greatest height when we put the peak right at that observation.

If you’ve ever seen the phrase “maximum likelihood estimation,” this is the most basic example of it. In general, we look for the parameter values that maximize the likelihood of the observed data.

### Maximum likelihood example

Above, we used only a single observation. Let’s expand this to $n=3$ with three independent observations, 0, 1, and 2, from the same normal distribution. We know the standard deviation is 1.

For each mean we try, we calculate three heights and multiply them to get the likelihood.

{{many}}

The mean that gives us the largest product is the **maximum likelihood estimate**. Here it’s 1, the sample mean. Moving the mean toward either end increases the height at that specific point, but the product gets smaller.

### Log likelihood

If you’ve done any modeling, you may have seen the phrase **log likelihood**. When we multiply many small densities together, the product can get so small that a computer rounds it to zero.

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
