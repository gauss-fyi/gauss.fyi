use laravel::db::{self, Transaction, col, values};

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
    let Some(intro) = previous.strip_suffix(EDITED).or_else(|| previous.strip_suffix(ORIGINAL)) else {
        return Ok(());
    };
    let body = format!("{intro}{REVISED}");
    db::table("content_blocks")
        .filter(col("id").eq(id) & col("body").eq(previous) & col("has_draft").eq(false))
        .update(values! { body: body, updated_at: laravel::now() })
        .await?;
    Ok(())
}

const REVISED: &str = r#"Computers have trouble with very small numbers and can eventually round the product to zero. This is called *underflow*.

Adding the logs of a set of positive values and exponentiating the result is the same as multiplying those values.

Here we’ll use the natural log. Let’s take the log of each of the three heights above and add them. (We round only for display.)

{{logSum}}

If we exponentiate the sum, we get the same likelihood we got above by multiplying the three heights.

{{exponentiate}}

This is why we use logarithms for maximum likelihood estimation. By adding log likelihoods, we avoid underflow. And because the logarithm is a strictly increasing function, maximizing the log likelihood gives us exactly the same parameter estimates as maximizing the likelihood."#;

const EDITED: &str = r#"Computers have trouble with very small numbers and can eventually round the product to zero, with no decimal point. This is called "underflow."

Adding the logs of some set of values and exponentiating the result is the same as multiplying those values.

Here we’ll use the natural log. Let’s take the log of each of the three heights above and add them.

{{logSum}}

If we exponentiate the sum, we get the same likelihood we got above by multiplying the three heights.

{{exponentiate}}

This is why we use logarithms for maximum likelihood estimation. Compared to multiplication, adding is easy for computers, keeps the values it needs to work with smaller, and avoid underflow."#;

const ORIGINAL: &str = r#"Computers have trouble with very small numbers and can eventually round the product to 0.

Adding the logs of the densities gives us the log of their product. Here we’ll use the natural log. Let’s take the log of each of the three heights above and add them. (We round only for display.)

{{logSum}}

If we exponentiate the sum, we get the same likelihood we got above by multiplying the three heights.

{{exponentiate}}"#;
