use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let original = r#"### What happens when we exponentiate it?

Raising $e$ (about 2.718) to a negative power gives us a number between 0 and 1. At the center we get $e^0=1$. As we move farther from the center, the exponent becomes more negative and the height approaches zero.

If we substitute $(x-\mu)/\sigma$ for $z$, we get the exponential part of the normal formula.

$$e^{-z^2/2}=e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

Below, we plot $e^{-z^2/2}$ for every value of $z$ from $-3$ to $3$ in increments of $0.1$."#;
    let revised = r#"It almost looks like the normal curve, but it's not quite there.

### Exponentiating $-\frac{z^2}{2}$

Raising $e$ to a negative power results in a number between 0 and 1, up to $e^0=1$. (One can see the utility of this operation for bounding probability distributions between 0 and 1.) If we exponentiate $-\frac{z^2}{2}$, we get:

$$e^{-\frac{z^2}{2}}$$

If we substitute in the full definition of $z$, $(x-\mu)/\sigma$, we get the right-half of the normal formula.

$$e^{-z^2/2}=e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

See what happens below when we plug every value of $z$ from $-4$ to $4$ in increments of $0.1$ into the above equation and plot it."#;
    let old_intro = "Se what happens below when we plug every value of $z$ from $-3$ to $3$";
    let new_intro = "See what happens below when we plug every value of $z$ from $-4$ to $4$";
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks
         SET body = REPLACE(REPLACE(body, {original}, {revised}), {old_intro}, {new_intro}), updated_at = {now}
         WHERE block_key = 'step-4' AND NOT has_draft
           AND (strpos(body, {original}) > 0 OR strpos(body, {old_intro}) > 0)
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
