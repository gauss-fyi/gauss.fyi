use laravel::db::{self, Json, Transaction, col, values};

fn separate_examples(text: &str) -> laravel::Result<String> {
    let skewed = "### Skewed populations";
    let mut body = if text.contains(skewed) {
        text.replacen(skewed, &format!("{{{{normal}}}}\n\n{skewed}"), 1)
    } else {
        // A fresh database has the original combined introduction.
        let (intro, rest) = text
            .split_once("\n\n")
            .ok_or_else(|| std::io::Error::other("Missing CLT introduction"))?;
        format!("### Normally distributed populations\n\n{intro}\n\n{{{{normal}}}}\n\n{skewed}\n\n{rest}")
    };
    body = body.replace("{{shapes}}", "{{skewed}}");
    let (before, examples) = body
        .split_once(":::details Can a sample of 1,000 still be too small?")
        .ok_or_else(|| std::io::Error::other("Missing CLT rare event example"))?;
    let (rare, after) = examples
        .split_once("\n:::")
        .ok_or_else(|| std::io::Error::other("Missing end of CLT rare event example"))?;
    let rare = rare.replace("{{rare}}", r#"We standardize the number of events by subtracting $np$ and dividing by $\sqrt{np(1-p)}$. This gives the same z-score as standardizing the sample proportion. The bars show the simulated results. The blue curve smooths over the gaps between possible values.

{{rare}}"#);
    Ok(format!(
        r#"{before}### Bimodal populations

A sample from a population with two peaks can include observations from either peak. With a sample size of 2, we can get two observations from the lower peak, two from the upper peak, or one from each. How many peaks do we see in the distribution of sample means?

{{{{bimodal}}}}

### A binomial example

Can a sample of 1,000 still be too small?{rare}{after}"#,
    ))
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let (id, current, draft) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'central-limit-theorem' AND p.slug = 'sample-means'
         AND b.block_key = 'step-2' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    .ok_or_else(|| std::io::Error::other("Missing CLT comparison step"))?;
    let body = separate_examples(&current)?;
    let draft_body = draft.as_deref().map(separate_examples).transpose()?;
    let slots = Json(crate::cms::extract_slots(&body));
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, slots: slots, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
