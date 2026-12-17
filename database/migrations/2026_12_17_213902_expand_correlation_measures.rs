use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, page_id, body, draft)) = db::query!(
        "SELECT b.id, b.concept_page_id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let numbers = numbers_page(&body);
    let updated_draft = draft.as_deref().map(numbers_page);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            label: "Two numbers",
            title: "Correlation between two numerical variables",
            slots: Json(crate::cms::extract_slots(&numbers)),
            body: numbers,
            draft_body: updated_draft,
            updated_at: laravel::now(),
        })
        .await?;

    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page_id,
            block_key: "step-4",
            position: 3,
            label: "Two categories",
            title: "Association between two categorical variables",
            body: CATEGORIES,
            slots: Json(crate::cms::extract_slots(CATEGORIES)),
            has_draft: false,
            created_at: laravel::now(),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn numbers_page(body: &str) -> String {
    let pearson = body.replace("{{plot}}\n\n", "").replace("{{plot}}", "");
    let pearson = pearson.replacen(ORIGINAL_INTRO, NUMBERS, 1);
    format!("{}\n\n{RANKS}", pearson.trim())
}

const ORIGINAL_INTRO: &str = r#"If we switch from pounds to kilograms, the [covariance](/concepts/covariance/paired-data#covariance-to-correlation) changes. The relationship stays the same. To get a unitless measure, we divide the covariance by the product of the two [standard deviations](/concepts/standard-deviation/spread)."#;

const NUMBERS: &str = r#"### Pearson’s correlation

We’ll use the same nine pairs of measurements from the previous page. Let $x$ be weight and $y$ be hours of sleep per day.

To calculate the [covariance](/concepts/covariance/paired-data#covariance-to-correlation), we subtract each variable’s mean from each observation, multiply the two deviations in each pair, then average the products. We’ll treat these nine observations as the whole population.

$$\operatorname{Cov}(x,y)=\frac{1}{n}\sum_{i=1}^{n}(x_i-\bar x)(y_i-\bar y)$$

Try switching the unit of weight at the top of the page. The covariance and the [standard deviation](/concepts/standard-deviation/spread) of weight change by the same factor. When we divide the covariance by both standard deviations, the units cancel. That gives us **Pearson’s correlation coefficient** $r$."#;

const RANKS: &str = r#"### Spearman’s rank correlation

What if the heaviest cat sleeps the most, the second heaviest sleeps the second most, and so on? The two measurements would be in exactly the same order, even if the points followed a curve.

To calculate **Spearman’s rank correlation** $r_s$, we rank the weights from lightest to heaviest and the sleep times from shortest to longest. If two values tie for second and third place, each gets rank $2.5$.

We then calculate Pearson’s correlation on the ranks $R_x$ and $R_y$.

$$r_s=\frac{\operatorname{Cov}(R_x,R_y)}{\operatorname{SD}(R_x)\operatorname{SD}(R_y)}$$

{{plot}}

{{rankCalculation}}

Try the curved example. How far can you move the highest point down before its rank changes?"#;

const CATEGORIES: &str = r#"### Two yes-or-no questions

Does the cat go outside? Has it been spayed or neutered? We’ll use made-up counts and code each answer as $0$ for no and $1$ for yes.

If we calculate Pearson’s $r$ for those pairs of zeros and ones, we get the **phi coefficient** $\phi$. We can also calculate it directly from the four counts $a$, $b$, $c$, and $d$ in a two-by-two table.

$$\phi=\frac{ad-bc}{\sqrt{(a+b)(c+d)(a+c)(b+d)}}$$

{{counts}}

Try reversing the codes for one variable. The sign of $\phi$ changes, even though the association is just as strong.

### More than two categories

We can split the cats that go outside into those that also spend time indoors and those that live outdoors full time. We now have three categories for where a cat lives.

**Cramér’s V** measures the strength of the association on a scale from $0$ to $1$. In a two-by-two table, $V=|\phi|$. With three rows we can still calculate $V$, and we don’t have to assign a number to each place a cat might live.

{{split}}

:::details Cramér’s V calculation

If the variables were independent, we’d expect the same proportion of spayed or neutered cats in each row. We calculate the expected count $E$ for each cell and compare it with the observed count $O$.

$$E=\frac{\text{row total}\times\text{column total}}{n}$$

$$\chi^2=\sum_{\text{cells}}\frac{(O-E)^2}{E}$$

For a table with $R$ rows, $C$ columns, and $n$ observations, we calculate

$$V=\sqrt{\frac{\chi^2}{n\min(R-1,C-1)}}.$$

{{chiSquare}}

:::"#;
