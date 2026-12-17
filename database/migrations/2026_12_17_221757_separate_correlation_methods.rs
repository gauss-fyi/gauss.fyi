use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let blocks = db::query!(
        "SELECT b.concept_page_id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key IN ('step-2', 'step-3', 'step-4')
         ORDER BY b.block_key FOR UPDATE OF b"
    )
    .select_as::<(i64, String, Option<String>)>()
    .await?;
    let [numbers, zero, categories] = blocks.as_slice() else {
        return Ok(());
    };
    let page = numbers.0;
    let bodies = separate(&numbers.1, &zero.1, &categories.1)?;
    let drafts = separate(
        numbers.2.as_deref().unwrap_or(&numbers.1),
        zero.2.as_deref().unwrap_or(&zero.1),
        categories.2.as_deref().unwrap_or(&categories.1),
    )?;

    for (i, (label, title)) in [
        ("Pearson’s r", "Pearson’s $r$"),
        ("Spearman’s rho", r"Spearman’s $\rho$"),
        ("Phi", r"Phi ($\phi$)"),
        ("Cramér’s V", "Cramér’s $V$"),
        ("Other methods", "Other measures of association"),
    ]
    .into_iter()
    .enumerate()
    {
        let key = format!("step-{}", i + 2);
        let body = &bodies[i];
        let draft = (drafts[i] != *body).then_some(&drafts[i]);
        let slots = Json(crate::cms::extract_slots(body));
        if i < blocks.len() {
            db::table("content_blocks")
                .filter(col("concept_page_id").eq(page) & col("block_key").eq(key))
                .update(values! {
                    label: label, title: title, body: body, slots: slots,
                    draft_body: draft, has_draft: draft.is_some(), updated_at: laravel::now(),
                })
                .await?;
        } else {
            db::table("content_blocks")
                .insert(values! {
                    concept_page_id: page, block_key: key, position: (i+1) as i32,
                    label: label, title: title, body: body, slots: slots,
                    draft_body: draft, has_draft: draft.is_some(),
                    created_at: laravel::now(), updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}

fn separate(numbers: &str, zero: &str, categories: &str) -> laravel::Result<[String; 5]> {
    let (pearson, ranks) = numbers
        .split_once(r"### Spearman’s $\rho$")
        .ok_or_else(|| std::io::Error::other("Missing Spearman section in correlation lesson"))?;
    let (phi, cramer) = categories
        .split_once("### More than two categories")
        .ok_or_else(|| std::io::Error::other("Missing Cramér section in correlation lesson"))?;

    let pearson = pearson
        .replace(INTRO, "Pearson’s $r$ measures the direction and strength of a linear relationship between two numerical variables.")
        .replace("We’ll calculate both coefficients using the same nine cats.", "We’ll calculate $r$ for these nine cats.")
        .replace("### Pearson’s $r$\n\n", "");
    let zero = zero.replace("{{plot}}", "{{zeroPlot}}");
    let ranks = ranks
        .trim()
        .replace("{{rankCalculation}}", "{{plot}}\n\n{{rankCalculation}}");
    Ok([
        format!("{}\n\n### Zero correlation\n\n{zero}", pearson.trim()),
        ranks,
        phi.trim()
            .trim_start_matches("### Two yes-or-no questions\n\n")
            .to_owned(),
        cramer.trim().to_owned(),
        OTHER.to_owned(),
    ])
}

const INTRO: &str = r"Two common measures of correlation are **Pearson’s $r$** and **Spearman’s $\rho$** (rho). Pearson’s $r$ uses the measurements themselves. Spearman’s $\rho$ uses their ranks.";

const OTHER: &str = r#"- [Kendall’s tau](https://en.wikipedia.org/wiki/Kendall_rank_correlation_coefficient)
- [Goodman and Kruskal’s gamma](https://en.wikipedia.org/wiki/Goodman_and_Kruskal%27s_gamma)
- [Point-biserial correlation](https://en.wikipedia.org/wiki/Point-biserial_correlation_coefficient)
- [Polychoric correlation](https://en.wikipedia.org/wiki/Polychoric_correlation)
- [Partial correlation](https://en.wikipedia.org/wiki/Partial_correlation)
- [Intraclass correlation](https://en.wikipedia.org/wiki/Intraclass_correlation)
- [Distance correlation](https://en.wikipedia.org/wiki/Distance_correlation)
- [Correlation ratio](https://en.wikipedia.org/wiki/Correlation_ratio)"#;
