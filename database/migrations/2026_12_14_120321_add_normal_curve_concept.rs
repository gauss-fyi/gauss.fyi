use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    db::table("concepts")
        .filter(col("position").ge(3))
        .increment("position", 1)
        .await?;
    let concept_id: i64 = db::table("concepts").insert_get_id(values! {
        slug: "normal-curve",
        title: "What is the formula for a normal curve?",
        summary: "See how to calculate the height of a normal curve at any point and what each part of the formula does.",
        position: 3,
        section_id: section_id,
        simulations: Json(vec!["formula"]),
        component: "Concepts/NormalCurve",
        tags: Json(vec!["distributions", "normal-distribution"]),
        created_at: laravel::now(),
        updated_at: laravel::now(),
    }, "id").await?;
    let page_id: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: concept_id,
                slug: "formula",
                position: 0,
                label: "Formula",
                has_draft: false,
                published_at: laravel::now(),
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            "id",
        )
        .await?;
    for (position, (label, title, body)) in STEPS.iter().copied().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page_id,
                block_key: format!("step-{}", position + 1),
                position: position as i32,
                label: label,
                title: title,
                body: body,
                slots: Json(crate::cms::extract_slots(body)),
                has_draft: false,
                created_at: laravel::now(),
                updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str)] = &[
    (
        "The normal curve",
        "What determines the shape of a normal curve?",
        r#"We can draw a normal curve if we know two numbers, the mean $\mu$ and the standard deviation $\sigma$. Let’s start with a mean of 0 and a standard deviation of 1. We call this the **standard normal distribution**.

Drag the peak to change the mean. Drag either blue point to change the standard deviation.

{{curve}}

Changing the mean moves the entire curve. Increasing the standard deviation widens the curve and lowers its peak."#,
    ),
    (
        "Height and probability",
        "How do we calculate the height of the curve?",
        r#"To draw the curve, we pick a value on the horizontal axis, $x$, and calculate how high to put the point above it. We repeat that calculation for as many values of $x$ as we like.

We use the **normal probability density function** to calculate that height, $f(x)$.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

Click or tap the curve to see how we calculate its height at that point.

{{height}}

### Probability density and area

The height tells us how concentrated the probability is near $x$. For a narrow interval around $x$, we can estimate the probability by multiplying the height by the width of the interval.

The probability that a value lies between two points is the **area** under the curve between them. The total area under the curve is 1.

{{interval}}

Move the two ends of the interval closer together. At a single point the width is zero, so the probability is zero even at the peak of the curve."#,
    ),
    (
        "Distance from the mean",
        "How far is x from the mean?",
        r#"Let’s take the formula apart. We subtract the mean from $x$ and divide the difference by the standard deviation. The result, called a **z-score**, tells us how many standard deviations above or below the mean $x$ is.

A difference of 2 is two standard deviations above the mean when $\sigma = 1$ and one standard deviation above it when $\sigma = 2$.

{{distance}}

A point one standard deviation below the mean has a z-score of $-1$. A point one standard deviation above it has a z-score of $1$. When we square those numbers we get 1 in both cases. That’s why points equally far from the mean have the same height.

We can now write the exponent in the formula in terms of $z$.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2=-\frac{z^2}{2}$$"#,
    ),
    (
        "The bell shape",
        "Where does the bell shape come from?",
        r#"Squaring $z$ gives us a U-shaped curve. We change the sign to turn it upside down and divide by 2 to make it wider. Except at $z=0$, every height is now negative. A probability density can’t be negative.

{{shape}}

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center the exponent becomes more negative and the height approaches zero.

Dividing the exponent by 2 gives the resulting normal distribution a standard deviation of 1 on the $z$ scale. Without the 2 the standard deviation would be about 0.71."#,
    ),
    (
        "The area under the curve",
        "Why do we divide by σ√(2π)?",
        r#"A probability density curve must have a total area of 1. When the standard deviation is 1, the area under $e^{-z^2/2}$ is $\sqrt{2\pi}$, or about 2.51. We can calculate that area using an integral. Dividing every height by the same number divides the area by that number too. So we divide each height by $\sqrt{2\pi}$.

{{area}}

If we double the standard deviation, the curve stretches to twice its original width. To keep the area at 1 we have to cut every height in half. That’s why we also divide by $\sigma$."#,
    ),
    (
        "The complete formula",
        "How do the pieces fit together?",
        r#"We use the mean to center the curve and the standard deviation to set its width. The exponential gives us the bell shape. The factor in front makes the total area equal to 1.

{{pieces}}

Leave out one part of the formula at a time to see how the center, width, and area change."#,
    ),
    (
        "Likelihood",
        "How do we use the height to estimate a mean?",
        r#"When we know the mean, we can calculate the height at any value of $x$. When we’ve observed $x$ and the mean is unknown, we can use the same formula to estimate the mean.

Let’s hold our observation and the standard deviation constant. We can try different means and compare the heights of the resulting curves at our observation. As a function of the mean, that same height is the **likelihood**.

{{one}}

With one observation we get the greatest height when we put the peak right at that observation. With several observations we have to consider them all.

### Maximum likelihood

Let’s use three independent observations, 0, 1, and 2, from the same normal distribution. We know the standard deviation is 1. For each mean we try, we calculate three heights and multiply them to get the likelihood.

{{many}}

The mean that gives us the largest product is the **maximum likelihood estimate**. Here it’s 1, the sample mean. Moving the mean toward either end increases the height at that end, but the product gets smaller."#,
    ),
];
