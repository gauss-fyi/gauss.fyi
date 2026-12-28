use laravel::db::{self, Json, Transaction, values};

const TITLE: &str = "What is the law of large numbers?";
const BODY: &str = r#"Suppose we draw observations independently from the same population. If the population mean is finite, the **law of large numbers** tells us that the sample mean converges to the population mean as the sample size increases. Any one observation can still move the average farther away.

### Coin flips

If we count heads as 1 and tails as 0, the mean is the proportion of flips that come up heads. For a fair coin, the probability of heads is 50%.

{{coin}}

### A 20-sided die

Each face of a fair die has a 1 in 20 chance of coming up on each roll. We can track all 20 proportions at once.

{{die}}

### Heights

We draw heights from a simulated normal population with a mean of 170 cm and a standard deviation of 10 cm.

{{height}}

### Annual incomes

In this simulated population, the mean annual income is $60,000. Most people earn less than the mean. A few earn much more.

{{income}}"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let (section, position) =
        db::query!("SELECT section_id, position FROM concepts WHERE slug = 'sampling-distribution'")
            .select_one_as::<(i64, i32)>()
            .await?
            .ok_or_else(|| std::io::Error::other("Missing sampling distribution lesson"))?;
    db::query!("UPDATE concepts SET position = position + 1 WHERE position >= {position}")
        .update()
        .await?;
    let id: i64 = db::table("concepts")
        .insert_get_id(
            values! {
                slug: "law-of-large-numbers", title: TITLE,
                summary: "See how sample proportions and means change as we make more observations.",
                section_id: section, position: position, simulations: Json(["overview"]),
                component: "Concepts/LawOfLargeNumbers", level: "Beginner", tags: Json(["sampling", "probability"]),
                created_at: &now, updated_at: &now,
            },
            "id",
        ).await?;
    let page: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: id, slug: "overview", label: "Overview", title: TITLE, position: 0,
                has_draft: false, published_at: &now, created_at: &now, updated_at: &now,
            },
            "id",
        )
        .await?;
    db::table("content_blocks")
        .insert(values! {
            concept_page_id: page, block_key: "step-1", position: 0, label: "Overview",
            title: "Sample proportions and means", body: BODY, slots: Json(crate::cms::extract_slots(BODY)),
            has_draft: false, created_at: &now, updated_at: &now,
        })
        .await?;
    Ok(())
}
