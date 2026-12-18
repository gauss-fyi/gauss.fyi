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

    let updated = describe_methods(&body);
    let updated_draft = draft.as_deref().map(describe_methods);
    if updated == body && updated_draft == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: updated,
            draft_body: updated_draft,
            updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}

fn describe_methods(body: &str) -> String {
    body.split('\n')
        .map(|line| {
            let Some((link, description)) = line.split_once(") ") else {
                return line.to_owned();
            };
            let revised = match description {
                "compares two rankings. For each pair of cats, do height and weight put them in the same order?" | "compares two rankings; simil" => "compares two rankings by counting how often they put pairs of observations in the same order or in opposite orders.",
                "measures the linear relationship between weight and hours of sleep after adjusting for another variable, such as age." => "measures the linear relationship between two variables, holding another constant.",
                "can assess how closely two people agree when measuring the same cats’ heights." | "can assess how closely raters agree (e.g., two judges rating the same piece of art)" => "can assess how closely raters agree (e.g., two judges rating the same piece of art).",
                "can detect a U-shaped relationship that Pearson’s $r$ might miss, as when the lightest and heaviest cats sleep the most." | "can detect non-linear relationship that Pearson’s $r$ might miss." => "can detect nonlinear relationships that Pearson’s $r$ might miss.",
                "measures whether cats rated higher on one ordered scale, like activity, also tend to rank higher on another, like appetite. It skips pairs tied on either scale." | "measures how ordinal measures covary" => "measures how two ordinal variables covary. It excludes pairs tied on either variable.",
                "estimates the correlation between activity and appetite when we rate both as low, medium, or high. It assumes the underlying traits follow a joint normal distribution." => "estimates the correlation between two continuous variables recorded as ordered categories. It assumes the underlying variables follow a joint normal distribution.",
                "relates a yes-or-no variable, like whether a cat goes outside, to a continuous one, like hours of sleep." => "measures the correlation between a binary variable and a continuous variable.",
                "works with two or more groups. Its square tells us what share of the variation in sleep time comes from differences between group means." => "measures how much group means differ relative to the overall spread of a continuous variable.",
                _ => return line.to_owned(),
            };
            format!("{link}) {revised}")
        })
        .collect::<Vec<_>>()
        .join("\n")
}
