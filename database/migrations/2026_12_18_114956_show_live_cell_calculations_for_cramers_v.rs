use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some((id, body, draft)) = db::query!(
        "SELECT b.id, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'correlation' AND p.slug = 'pearson'
           AND b.block_key = 'step-5' FOR UPDATE OF b"
    )
    .select_one_as::<(i64, String, Option<String>)>()
    .await?
    else {
        return Ok(());
    };

    let body = update_layout(&body);
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: &body,
            slots: Json(crate::cms::extract_slots(&body)),
            draft_body: draft.as_deref().map(update_layout),
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn update_layout(body: &str) -> String {
    let original = r"$$\chi^2=\sum_{\text{cells}}\frac{(O-E)^2}{E}$$

For a table with $R$ rows, $C$ columns, and $n$ observations, we calculate

$$V=\sqrt{\frac{\chi^2}{n\min(R-1,C-1)}}.$$

{{chiSquare}}";
    let worked = r"For each cell, we square the difference between the observed and expected counts and divide by the expected count. Then we add up the results.

{{chiSquare}}

You might recognize this sum as the **chi-square statistic** ($\chi^2$).

To calculate Cramér’s $V$, we use the number of cats $n$, the number of rows $R$, and the number of columns $C$. The $\min$ in the formula means we use the smaller of $R-1$ and $C-1$.

$$V=\sqrt{\frac{\chi^2}{n\min(R-1,C-1)}}$$

{{cramersV}}";
    body.replace(original, worked)
}
