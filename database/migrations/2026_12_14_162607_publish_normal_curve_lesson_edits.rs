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
    db::query!(
        "UPDATE concept_pages SET title = 'What is the normal curve and what is its formula?', updated_at = {now}
         WHERE id = {page_id} AND title IS NULL AND NOT has_draft"
    )
    .update()
    .await?;
    db::query!(
        "UPDATE content_blocks SET title = 'What is the normal curve?', updated_at = {now}
         WHERE concept_page_id = {page_id} AND block_key = 'step-1'
           AND title = 'What determines the shape of a normal curve?' AND NOT has_draft"
    )
    .update()
    .await?;

    for &(key, original, revised) in EDITS {
        db::query!(
            "UPDATE content_blocks SET body = replace(body, {original}, {revised}), updated_at = {now}
             WHERE concept_page_id = {page_id} AND block_key = {key}
               AND NOT has_draft AND strpos(body, {original}) > 0"
        )
        .update()
        .await?;
    }
    Ok(())
}

const EDITS: &[(&str, &str, &str)] = &[
    (
        "step-1",
        r#"We can draw a normal curve if we know two numbers, the mean $\mu$ and the standard deviation $\sigma$. Let’s start with a mean of 0 and a standard deviation of 1. We call this the **standard normal distribution**.

Drag the orange point left or right to change the mean. Pull it up to narrow the curve or down to widen it. You can also drag either blue point to change the standard deviation."#,
        r#"Drawing the normal curve requires two parameters, the mean $\mu$ and the standard deviation $\sigma$. Let’s start with a mean of 0 and a standard deviation of 1. This is known as the **standard normal distribution**.

Below, you can drag the orange point left or right to change the mean. Pull it up to narrow the curve or down to increase the standard deviation and widen it. You can also drag either blue point to narrow or widen the standard deviation."#,
    ),
    (
        "step-1",
        r#"Changing the mean moves the entire curve. Increasing the standard deviation widens the curve and lowers its peak."#,
        r#"Changing the mean moves the location of the curve, while increasing the standard deviation widens it and lowers its peak."#,
    ),
    (
        "step-2",
        r#"Many introductory courses never introduce the formula for the normal curve because it is intimidating. But in fact, there is one."#,
        r#"Many introductory statistics courses never introduce the formula for the normal curve because it is intimidating. Here it is:"#,
    ),
    (
        "step-2",
        r#"The shape of the normal distribution is clear here.

The heights are probability densities and depend on the values of $\mu$ and $\sigma$. They are not measures of probability. For this reason, they have no obvious interpretation. For example, with a very small $\sigma$, heights can exceed 1.

While individual densities are hard to interpret, they are not without meaning. The normal curve is a probability density function, meaning the total *area* underneath it is 1. If we take the area under any part of the curve, we get the probability mass in that interval."#,
        r#"These points clearly follow the normal distribution.

The figure above labels the heights at a handful of values of $x$.

Specifically, the heights are probability densities. They depend on the values of $\mu$ and $\sigma$.

Heights are not measures of probability. For example, with a very small $\sigma$, heights can exceed 1. Heights have no obvious interpretation on their face.

While individual densities (heights) are hard to interpret, they are not without meaning. The normal curve is a probability density function, meaning the total *area* underneath it is 1. If we take the area under any part of the curve, we get the probability mass in that interval."#,
    ),
    (
        "step-2",
        r#"You can, in fact, do this calculus, but in practice software will do it for you."#,
        r#"You can, in fact, do this calculus, but in practice your statistical software will do it for you."#,
    ),
    (
        "step-1",
        r#"widens the it and lowers"#,
        r#"widens it and lowers"#,
    ),
    (
        "step-2",
        r#"The above figure annotates a handful of values of x. These are "heights.""#,
        r#"The figure above labels the heights at a handful of values of $x$."#,
    ),
    (
        "step-7",
        r#"By adding log likelihoods, we avoid underflow."#,
        r#"By adding log likelihoods, we avoid underflow and often simplify the calculations involved in estimating model parameters."#,
    ),
];
