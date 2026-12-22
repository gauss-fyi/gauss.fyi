use laravel::db::{self, Transaction, col, values};

fn link_reading(step: &str, body: &str) -> String {
    if step == "step-1" {
        return body
            .replace(
                "middle 95% of the normal distribution spans",
                "middle 95% of the [normal distribution](/concepts/normal-distribution) spans",
            )
            .replace(
                "a special name, the standard error.",
                "a special name, the [standard error](/concepts/sampling-distribution/sample-means#standard-error).",
            )
            .replace(
                "On the next page,",
                "On the [next page](/concepts/confidence-intervals#confidence-intervals),",
            );
    }

    let mut linked = body
        .replacen(
            "On the last page,",
            "On the [last page](/concepts/confidence-intervals#sampling-distribution),",
            1,
        )
        .replace(
            "calculate degrees of freedom for",
            "calculate [degrees of freedom](/concepts/degrees-of-freedom/free-values) for",
        )
        .replace(
            "we use Student’s $t$-distribution with",
            "we use [Student’s $t$-distribution](/concepts/t-distribution) with",
        )
        .replace("We will draw 1 million samples", "We will draw 5 million samples");
    let note = "Read here about why we use the t-distribution instead of the normal distribution for statistical inference with samples.";
    if !linked.contains("(/concepts/why-t)") {
        linked = if linked.contains(note) {
            linked.replace(note, &format!("[{note}](/concepts/why-t)"))
        } else {
            linked.replace(
                "to account for that extra uncertainty.",
                "to [account for that extra uncertainty](/concepts/why-t).",
            )
        };
    }
    linked
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let blocks = db::query!(
        "SELECT b.id, b.block_key, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'confidence-intervals' AND p.slug = 'mean'
           AND b.block_key IN ('step-1', 'step-2') FOR UPDATE OF b"
    )
    .select_as::<(i64, String, String, Option<String>)>()
    .await?;
    for (id, key, body, draft) in blocks {
        let revised = link_reading(&key, &body);
        let revised_draft = draft.as_deref().map(|text| link_reading(&key, text));
        if revised != body || revised_draft != draft {
            db::table("content_blocks")
                .filter(col("id").eq(id))
                .update(values! {
                    body: revised,
                    draft_body: revised_draft,
                    updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}
