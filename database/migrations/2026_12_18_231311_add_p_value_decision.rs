use laravel::db::{self, Json, Transaction, col, values};

fn add_decision(body: &str) -> String {
    let mut text = body
        .replace("Student's $t$ distribution", "Student's $t$-distribution")
        .replace(
            r"We then need to decide how unlikely our observed sample mean needs to be in in order to reject the null hypothesis. Most studies use $\alpha = 0.05$, but some fields have moved to smaller p-values like $\alpha = 0.01$. Fields like genetics and genomics use p-values lower than that.",
            SIGNIFICANCE,
        )
        .replace("For a two-sided test, we add", "For this two-sided test, we add")
        .replace("**how unusual our observed sample mean would** be", "**how unusual our observed t-statistic would be**")
        .replace(
            r#"[[ applet that says "In this case, our p-value is X and our alpha is Y so we reject or fail to reject the null ]]"#,
            "{{decision}}",
        );

    if !text.contains("{{alpha}}") {
        if text.contains(r"### Decide on $\alpha$") {
            text = text.replace(
                "### Calculate the test statistic",
                "{{alpha}}\n\n### Calculate the test statistic",
            );
        } else {
            text = text.replace(
                "{{hypothesis}}",
                &format!("{{{{hypothesis}}}}\n\n### Decide on $\\alpha$\n\n{SIGNIFICANCE}"),
            );
        }
    }
    if !text.contains("{{decision}}") {
        text.push_str("\n\n{{decision}}");
    }
    text
}

const SIGNIFICANCE: &str = r#"Before we collect our sample, we decide how small the p-value needs to be for us to reject the null hypothesis. We call this threshold the **significance level**, $\alpha$. We reject the null hypothesis if $p \leq \alpha$.

A common choice is $\alpha = 0.05$, but some studies use a smaller threshold, like $\alpha = 0.01$. Some studies in genetics and genomics use even smaller thresholds, such as $5 \times 10^{-8}$ [@yengo2022].

{{alpha}}"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-3' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = add_decision(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(add_decision),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
