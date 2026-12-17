use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, draft)) = db::query!(
        "SELECT b.id, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: PEARSON,
            draft_body: draft.map(|text| text.replace("{{zeroPlot}}", "")),
            slots: Json(crate::cms::extract_slots(PEARSON)),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const PEARSON: &str = r#"Pearson’s $r$ measures the direction and strength of a linear relationship between two numerical variables.

Generate a data set below by drawing a line, or move the points yourself. The plot automatically recalculates $r$.

{{plot}}

### How Pearson’s $r$ is calculated

In this example, let $x$ be weight and $y$ be hours of sleep per day. We’ll treat these nine cats as the whole population, so we divide by $n$ when calculating the covariance and both variances.

To calculate the [covariance](/concepts/covariance/paired-data#covariance-to-correlation), we subtract each variable’s mean from each value to get the two deviations, $d_x=x_i-\bar{x}$ and $d_y=y_i-\bar{y}$. We multiply the two deviations in each pair, $(x_i-\bar{x})\times(y_i-\bar{y})$. We do this for every observation and then average the products.

$$\operatorname{Cov}(x,y)=\frac{1}{n}\sum_{i=1}^{n}(x_i-\bar x)(y_i-\bar y)$$

To move from covariance to Pearson’s $r$, we divide the covariance by the product of the two variables’ [standard deviations](/concepts/standard-deviation/spread). The units cancel out. The result is a value from $-1$ to $1$, provided neither standard deviation is zero.

$$r=\frac{\operatorname{Cov}(x,y)}{\operatorname{SD}(x)\operatorname{SD}(y)}$$

{{calculation}}

The logic is a bit easier to see if we convert each pair of measurements to z-scores. We divide each deviation by its variable’s standard deviation.

$$z_x=\frac{d_x}{\operatorname{SD}(x)}\qquad z_y=\frac{d_y}{\operatorname{SD}(y)}$$

The z-scores for each variable have a mean of $0$ and a standard deviation of $1$. So Pearson’s $r$ is just the covariance of the z-scores, which is the average of the products in the last column.

$$r=\operatorname{Cov}(z_x,z_y)=\frac{1}{n}\sum_{i=1}^{n}z_{x,i}z_{y,i}$$

The average is largest when the two z-scores in every pair are equal ($r=1$) and smallest when they’re exact opposites ($r=-1$).

:::details Proof that r stays between −1 and 1

For each variable, the average squared z-score is $1$. If we square the difference between the two z-scores in each pair and take the average, we get

$$\operatorname{mean}[(z_x-z_y)^2]=1-2r+1=2-2r.$$

A square can’t be negative, so $2-2r\geq 0$ and $r\leq 1$.

Squaring the sum of each pair and taking the average gives $2+2r\geq 0$, so $r\geq -1$.

:::"#;
