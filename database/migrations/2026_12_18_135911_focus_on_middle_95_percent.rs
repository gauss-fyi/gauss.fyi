use laravel::db::{self, Json, Transaction, col, values};

const WIDTH: &str = r#"The middle 95% of our sample means fall between {{lower95}} (LL) and {{upper95}} (UL).

**Width** = {{upper95}} − {{lower95}} ≈ **{{width}}**

:::details What happens if we divide the width by 4?

{{width}} ÷ 4 ≈ **{{quarterWidth}}**

The standard deviation of the sampling distribution in our simulation is **{{sd}}**.

When the sampling distribution is approximately normal, the middle 95% spans about four standard deviations. That’s why dividing the width by 4 gives us a close estimate of the standard deviation.

:::"#;

fn focus_on_middle(body: &str) -> String {
    body.replace(
        "The bars above the histogram show the middle 68%, 95%, and 99% of our simulated sample means.",
        "The bar above the histogram shows the middle 95% of our simulated sample means.",
    )
    .replace("The standard deviation of the sampling distribution in our simulation is {{sd}}.\n\n", "")
    .replace("The standard deviation of the sampling distribution in our simulation was {{sd}}.\n\n", "")
    .replace("{{simulatedCoverage}}\n\n- The middle 68% of our sample means fall between {{lower68}} and {{upper68}}.\n- The middle 95% of our sample means fall between {{lower95}} and {{upper95}}.\n- The middle 99% of our sample means fall between {{lower99}} and {{upper99}}.", WIDTH)
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key = 'step-1' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };
    let body = focus_on_middle(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            slots: Json(crate::cms::extract_slots(&body)),
            body: body,
            draft_body: draft.as_deref().map(focus_on_middle),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
