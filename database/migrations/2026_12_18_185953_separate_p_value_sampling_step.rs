use laravel::db::{self, Json, Transaction, col, values};

fn split_lesson(body: &str) -> laravel::Result<(String, String)> {
    let (intro, question) = body
        .split_once("{{sample}}")
        .ok_or_else(|| std::io::Error::other("Missing sample in the p-value lesson"))?;
    let (_, results) = question
        .split_once("{{distribution}}")
        .ok_or_else(|| std::io::Error::other("Missing p-value simulation"))?;

    let intro = intro
        .replace(
            "in the context of a null hypothesis significance testing",
            "in the context of null hypothesis significance testing",
        )
        .replace("about two miles per day\n", "about {{populationMean}} per day.\n")
        .replace(r"$H_0: \mu = 2$", r"$H_0: \mu =$ {{populationMean}}")
        .replace("less than 2 miles per day", "less than {{populationMean}} per day");
    let first = r#"{{sample}}

Our sample mean is **{{sampleMean}}**. The null hypothesis says the population mean is **{{populationMean}}**.

**How unusual is our sample mean if the null hypothesis is true?**"#;
    let second = r#"The **sampling distribution of the mean** tells us how the means of all possible samples of the same size are distributed.

{{sample}}

Our sample of {{sampleSize}} cats had a mean of **{{sampleMean}}**. Suppose the null hypothesis is true and the population mean is {{populationMean}}.

We draw 10,000 samples of size {{sampleSize}} and calculate the mean for each sample. How many of those means are at least as far from {{populationMean}} as ours, in either direction?

{{distribution}}"#;
    Ok((format!("{intro}{first}"), format!("{second}{results}")))
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((page, title, body, draft)) = db::query!(
        "SELECT b.concept_page_id, b.title, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'p-values' AND p.slug = 'null-hypothesis'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let (first, second) = split_lesson(&body)?;
    let drafts = draft.as_deref().map(split_lesson).transpose()?;
    let first_draft = drafts.as_ref().map(|d| &d.0);
    let second_draft = drafts.as_ref().map(|d| &d.1).filter(|body| **body != second);

    // Keep the calculation step's edits and revision history on the same record.
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-2"))
        .update(values! {
            block_key: "step-3", position: 2, label: "Calculating p-values", updated_at: laravel::now(),
        })
        .await?;
    db::table("content_blocks")
        .filter(col("concept_page_id").eq(page) & col("block_key").eq("step-1"))
        .update(values! {
            label: "Hypothesis testing",
            title: title.replace("null hypothesis significant testing", "null hypothesis significance testing"),
            body: &first, draft_body: first_draft,
            slots: Json(crate::cms::extract_slots(&first)), updated_at: laravel::now(),
        })
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-2", position: 1,
            label: "Sampling distribution", title: "The sampling distribution under the null hypothesis",
            body: &second, slots: Json(crate::cms::extract_slots(&second)),
            draft_body: second_draft, has_draft: second_draft.is_some(),
            created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
