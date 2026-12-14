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
    let aside = " (One can see the utility of this operation for bounding probability distributions between 0 and 1.)";
    db::query!(
        "UPDATE content_blocks SET body = REPLACE(body, {aside}, ''), updated_at = {now}
         WHERE concept_page_id = {page_id} AND block_key = 'step-4'
           AND NOT has_draft AND strpos(body, {aside}) > 0"
    )
    .update()
    .await?;

    let original = format!("{FORMULA}\n\n{ORIGINAL}");
    let started = format!(
        r#"In the last section, we focused on the heart of the normal function:

[ last part ]

But the full normal function looks like this:

{FORMULA}

We divide everything by $\sigma \sqrt{{2\pi}}$. Why?

{ORIGINAL}"#
    );
    let revised = format!("{FORMULA}\n\n{AREAS}");
    db::query!(
        "UPDATE content_blocks SET body = {revised}, updated_at = {now}
         WHERE concept_page_id = {page_id} AND block_key = 'step-5'
           AND NOT has_draft AND body IN ({original}, {started})"
    )
    .update()
    .await?;
    Ok(())
}

const FORMULA: &str = r#"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$"#;

const AREAS: &str = r#"At the end of the last section, we integrated $e^{-z^2/2}$ from $-2$ to $2$ and found that the area was about $2.393$. We expected about $0.95$ for the same interval under the standard normal curve. What happened?

We used only the exponential part of the formula. If we integrate that part over the *entire* curve, we get

$$\int_{-\infty}^{\infty} e^{-z^2/2}\,dz = \sqrt{2\pi} \approx 2.51$$

What fraction of that area lies between $-2$ and $2$? Look what happens when we divide the area from $-2$ to $2$ by $2.51$.

$$\frac{\displaystyle\int_{-2}^{2} e^{-z^2/2}\,dz}{\sqrt{2\pi}} \approx \frac{2.393}{2.51} \approx 0.95$$

There’s our familiar 95%. When we divide every height by $\sqrt{2\pi}$, we divide every area by $\sqrt{2\pi}$, too. The total area becomes 1.

### Why do we also divide by $\sigma$?

So far, we’ve been working with $z$-scores, where the standard deviation is 1. If we double the standard deviation, the curve stretches to twice its original width. That doubles the area. To keep the area at 1, we have to cut every height in half.

{{area}}

For any standard deviation $\sigma$, the area under the exponential part of the formula is $\sigma\sqrt{2\pi}$. So $\sigma\sqrt{2\pi}$ is just a scaling factor. We divide every height by it so the total area under the curve is 1. That’s it!"#;

const ORIGINAL: &str = r#"A probability density curve must have a total area of 1. When the standard deviation is 1, the area under $e^{-z^2/2}$ is $\sqrt{2\pi}$, or about 2.51. We can calculate that area using an integral. Dividing every height by the same number divides the area by that number too. So we divide each height by $\sqrt{2\pi}$.

{{area}}

If we double the standard deviation, the curve stretches to twice its original width. To keep the area at 1 we have to cut every height in half. That’s why we also divide by $\sigma$."#;
