use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'"
    )
    .scalar::<i64>()
    .await?
    else {
        return Ok(());
    };
    for &(key, label, title, body) in STEPS {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
            })
            .await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "step-1",
        "What is correlation?",
        r#"What is correlation?"#,
        r#"Two variables are correlated when they covary, or "move together" in a systematic way. Correlations can be strong or weak.

The **direction** of a correlation tells you how two variables move together. *Positive* correlation is when one variable goes up and the other also goes up. *Negative* correlation is when one variable goes up and the other goes down.

Correlations can be **strong** or **weak**. *Strongly correlated* variables move together tightly. *Weakly correlated* ones move together weakly. Just because a correlation is weak does not mean it is not real; many things in nature are weakly correlated.

### Measures of correlation

There are several measures of correlation, driven mostly by how the two variables are measured.

For example, the correlation of two **continuous** variables is typically measured using Pearson’s $r$, which measures the **direction and strength** of a **linear relationship**. Sometimes people use **Spearman's rank correlation** when the relationship is monotonic but not linear.

Measures of correlation for **categorical variables** also exist. For example, $\phi$ (Phi) measures the correlation between two binary variables; it is just a special case of Pearson's $r$. Another common measure of categorical variables is *Cramer's $V$*.

### Example: Pearson's $r$

The below plot shows the relationship between how many hours a cat sleeps on average and its weight. Pearson's $r$ is bounded between -1 and 1. $0$ means no linear relationship.

{{plot}}

You can use the buttons above to change the direction of the relationship. You can also click from one point to another to draw a line between those points. You can adjust the strength using the slider or by clicking and dragging the cats to move together more tightly or loosely.

When sleep time increases with weight, $r$ is positive. When sleep decreases as weight goes up, $r$ is negative. The closer $r$ is to $1$ or $-1$, the more closely the points follow a straight line. At either limit, the points lie exactly on the line.

On the upcoming pages, we will show you the math for common measures of association."#,
    ),
    (
        "step-2",
        "Pearson’s r",
        r#"Pearson’s $r$"#,
        r#"Pearson’s $r$ measures the direction and strength of a linear relationship between two numerical variables.

Generate a data set below by drawing a line, or move the points yourself. The plot automatically recalculates $r$.

{{plot}}

### How Pearson’s $r$ is calculated

In this example, let $x$ be weight and $y$ be hours of sleep per day. We have a total of nine cats.

To calculate the [covariance](/concepts/covariance/paired-data#covariance-to-correlation), we subtract each variable’s mean from each value to get the two deviations, $d_x=x_i-\bar{x}$ and $d_y=y_i-\bar{y}$. We multiply the two deviations in each pair, $(x_i-\bar{x})\times(y_i-\bar{y})$. We do this for every observation and then average the products.

$$\operatorname{Cov}(x,y)=\frac{1}{n}\sum_{i=1}^{n}(x_i-\bar x)(y_i-\bar y)$$

To move from covariance to Pearson’s $r$, we divide the covariance by the product of the two variables’ [standard deviations](/concepts/standard-deviation/spread). This removes the measurement scale, or "units", from the covariance. The result is a value from $-1$ to $1$.

$$r=\frac{\operatorname{Cov}(x,y)}{\operatorname{SD}(x)\operatorname{SD}(y)}$$

{{calculation}}

The logic is a bit easier to see if we convert each pair of measurements to z-scores. To calculate a z-score, we divide each deviation by its standard deviation.

$$z_x=\frac{d_x}{\operatorname{SD}(x)}\qquad z_y=\frac{d_y}{\operatorname{SD}(y)}$$

The z-scores for each variable always have a mean of $0$ and a standard deviation of $1$. That's why the units are removed: they "cancel out" when they are standardized. So Pearson’s $r$ is just the covariance of the z-scores, which is the average of the products in the last column of the data table above.

$$r=\operatorname{Cov}(z_x,z_y)=\frac{1}{n}\sum_{i=1}^{n}z_{x,i}z_{y,i}$$

The correlation is largest when the two z-scores in every pair are equal ($r=1$) and smallest when they’re exact opposites ($r=-1$).

:::details Proof that r stays between −1 and 1

For each variable, the average squared z-score is $1$. If we square the difference between the two z-scores in each pair and take the average, we get

$$\operatorname{mean}[(z_x-z_y)^2]=1-2r+1=2-2r.$$

A square can’t be negative, so this is true: $2-2r\geq 0$ and $r\leq 1$.

Squaring the sum of each pair and taking the average makes it so $2+2r\geq 0$, thus this is true: $r\geq -1$.

:::

### Interpretation

Strictly speaking, the closer to 1 or -1, the stronger the correlation. In practice, the strength of a correlation depends on the area of study. In the social sciences, for example, 0.5 is a strong correlation. In other areas of study, this may be considered modest. It is difficult to provide a hard and fast rule.

Correlations near 1 typically show up only in special cases, such as time series data, or where the data generating mechanism is programmatic, such as when a person's salary is determined exactly by their years of experience."#,
    ),
    (
        "step-3",
        "Spearman’s rho",
        r#"Spearman’s $\rho$"#,
        r#"Spearman's $\rho$ is the same thing as Pearson's $r$, but instead of using the values of each unit (e.g., a cat’s weight, how much they sleep), we convert the values to their *ranks* in the dataset.

This is useful in a few situations. If the relationship is curved but consistently increases or decreases, it can be a better measure of association. It also works if your data are ordinal, such as with rating scales (rate your pain 0-10) or Likert scales (1 = strongly disagree, 5 = strongly agree).

To calculate **Spearman’s rank correlation** $\rho$ for our cat data, we rank the weights from lightest to heaviest and the sleep times from shortest to longest. If two values tie for second and third place, each gets rank $2.5$.

Click "Curved" below to see how non-linear data can have a perfect Spearman's $\rho$ of 1 with a lower Pearson's $r$. Click "Ties" to introduce ties; then look at how they're recorded in the data table.

{{plot}}

{{rankCalculation}}

We then calculate [Pearson’s $r$](/concepts/correlation#pearsons-r) on the ranks $R_x$ and $R_y$.

$$\rho=\frac{\operatorname{Cov}(R_x,R_y)}{\operatorname{SD}(R_x)\operatorname{SD}(R_y)}$$

Try the curved example. How far can you move the highest point down before its rank changes?"#,
    ),
    (
        "step-4",
        "Phi",
        r#"Phi ($\phi$)"#,
        r#"Variables are not always numeric; often they are categories. We can still calculate measures of association for categorical variables.

The most simple and most common categorical variables have only two categories, often referred to as binary variables, typically coded as $0$ or $1$. The association between two binary variables can be measured with Phi, or $\phi$.

Like Spearman's $\rho$, Phi $\phi$ is a special case of Pearson's $r$. The math is the same, but all the values are 0 or 1.

For example, what if we wanted to see if cat owners who allow their cats to go outside are more likely to have their cats spayed or neutered?

{{cats}}

If we calculate Pearson’s $r$ for those pairs of zeros and ones, we get the **phi coefficient** $\phi$.

Phi measures how much the counts we observe differ from what we’d expect if the two variables were independent. Its sign tells us the direction of the association.

{{counts}}

The row and column totals are the **marginal totals**. To find the expected count for cell $a$, we multiply its row total by its column total and divide by the total number of cats.

{{expectedA}}

We calculate $\phi$ directly from the four observed counts $a$, $b$, $c$, and $d$ in a two-by-two table.

$$\phi=\frac{ad-bc}{\sqrt{(a+b)(c+d)(a+c)(b+d)}}$$

{{phiCalculation}}

* Click "Reverse 0 and 1" to reverse the codes for one variable. The sign of $\phi$ changes but the association stays the same.
* Click "Phi = 0" to remove the association. Notice how observed always equals expected.
* Click "Phi = 1" to introduce perfect association. Notice how two "kitty-corner" or diagonally opposite cells will always have 0 observed values, maximally defying their expectation."#,
    ),
    (
        "step-5",
        "Cramér’s V",
        r#"Cramér’s $V$"#,
        r#"Not all categorical measures are binary. What if our nominal variables have more than two categories? Cramér’s $V$ is a generalization of the Phi coefficient from binary variables to nominal variables with any number of categories.

Suppose we refined our measurement of whether cats are indoor or outdoor cats to be more specific: all indoor, all outdoor, or cats who spend time both indoors and outdoors.

{{cats}}

**Cramér’s V** measures the strength of the association on a scale from $0$ to $1$. In a two-by-two table, $V=|\phi|$. With three columns we can still calculate $V$, and we don’t have to assign a number to each place a cat might live.

{{split}}

### How to Calculate Cramér’s $V$

If the variables were independent, we’d expect the same proportion of spayed or neutered cats in each column. We calculate the expected count $E$ for each cell and compare it with the observed count $O$.

$$E=\frac{\text{row total}\times\text{column total}}{n}$$

For each cell, we square the difference between the observed and expected counts and divide by the expected count. Then we add up the results.

{{chiSquare}}

You might recognize this sum as the **chi-square statistic** ($\chi^2$).

To calculate Cramér’s $V$, we use the number of cats $n$, the number of rows $R$, and the number of columns $C$. The $\min$ in the formula means we use the smaller of $R-1$ and $C-1$.

$$V=\sqrt{\frac{\chi^2}{n\min(R-1,C-1)}}$$

{{cramersV}}"#,
    ),
    (
        "step-6",
        "Other methods",
        r#"Other measures of association"#,
        r#"### Two continuous measures

- [Kendall’s tau](https://en.wikipedia.org/wiki/Kendall_rank_correlation_coefficient) compares two rankings by counting how often they put pairs of observations in the same order or in opposite orders.
- [Partial correlation](https://en.wikipedia.org/wiki/Partial_correlation) measures the linear relationship between two variables, holding another constant.
- [Intraclass correlation](https://en.wikipedia.org/wiki/Intraclass_correlation) can assess how closely raters agree (e.g., two judges rating the same piece of art).
- [Distance correlation](https://en.wikipedia.org/wiki/Distance_correlation) can detect nonlinear relationships that Pearson’s $r$ might miss.

### Two categorical measures

- [Goodman and Kruskal’s gamma](https://en.wikipedia.org/wiki/Goodman_and_Kruskal%27s_gamma) measures how two ordinal variables covary.
- [Polychoric correlation](https://en.wikipedia.org/wiki/Polychoric_correlation) estimates the correlation between two continuous variables measured as ordered categories.

### One continuous and one categorical measure

- [Point-biserial correlation](https://en.wikipedia.org/wiki/Point-biserial_correlation_coefficient) measures the correlation between a binary variable and a continuous variable.
- [Correlation ratio](https://en.wikipedia.org/wiki/Correlation_ratio) measures how much group means differ relative to the overall spread of a continuous variable."#,
    ),
];
