use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-6' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    if body.trim() != ORIGINAL {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: METHODS,
            draft_body: draft.as_deref().map(|text| if text.trim() == ORIGINAL { METHODS } else { text }),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

const ORIGINAL: &str = r#"- [Kendall’s tau](https://en.wikipedia.org/wiki/Kendall_rank_correlation_coefficient)
- [Goodman and Kruskal’s gamma](https://en.wikipedia.org/wiki/Goodman_and_Kruskal%27s_gamma)
- [Point-biserial correlation](https://en.wikipedia.org/wiki/Point-biserial_correlation_coefficient)
- [Polychoric correlation](https://en.wikipedia.org/wiki/Polychoric_correlation)
- [Partial correlation](https://en.wikipedia.org/wiki/Partial_correlation)
- [Intraclass correlation](https://en.wikipedia.org/wiki/Intraclass_correlation)
- [Distance correlation](https://en.wikipedia.org/wiki/Distance_correlation)
- [Correlation ratio](https://en.wikipedia.org/wiki/Correlation_ratio)"#;

const METHODS: &str = r#"### Two continuous measures

- [Kendall’s tau](https://en.wikipedia.org/wiki/Kendall_rank_correlation_coefficient) compares two rankings. For each pair of cats, do height and weight put them in the same order?
- [Partial correlation](https://en.wikipedia.org/wiki/Partial_correlation) measures the linear relationship between weight and hours of sleep after adjusting for another variable, such as age.
- [Intraclass correlation](https://en.wikipedia.org/wiki/Intraclass_correlation) can assess how closely two people agree when measuring the same cats’ heights.
- [Distance correlation](https://en.wikipedia.org/wiki/Distance_correlation) can detect a U-shaped relationship that Pearson’s $r$ might miss, as when the lightest and heaviest cats sleep the most.

### Two categorical measures

- [Goodman and Kruskal’s gamma](https://en.wikipedia.org/wiki/Goodman_and_Kruskal%27s_gamma) measures whether cats rated higher on one ordered scale, like activity, also tend to rank higher on another, like appetite. It skips pairs tied on either scale.
- [Polychoric correlation](https://en.wikipedia.org/wiki/Polychoric_correlation) estimates the correlation between activity and appetite when we rate both as low, medium, or high. It assumes the underlying traits follow a joint normal distribution.

### One continuous and one categorical measure

- [Point-biserial correlation](https://en.wikipedia.org/wiki/Point-biserial_correlation_coefficient) relates a yes-or-no variable, like whether a cat goes outside, to a continuous one, like hours of sleep.
- [Correlation ratio](https://en.wikipedia.org/wiki/Correlation_ratio) works with two or more groups. Its square tells us what share of the variation in sleep time comes from differences between group means."#;
