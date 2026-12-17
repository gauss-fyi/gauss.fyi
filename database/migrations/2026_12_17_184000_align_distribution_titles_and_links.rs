use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (slug, old, heading, title, from, to) in [
        (
            "sampling-distribution",
            "What is a sampling distribution?",
            "What is a sampling distribution?",
            "What is the sampling distribution?",
            "See how a sampling distribution",
            "See how the sampling distribution",
        ),
        (
            "normal-distribution",
            "What is a normal distribution?",
            "What is a normal distribution?",
            "What is the normal distribution?",
            "",
            "",
        ),
        (
            "normal-curve",
            "What is the formula for a normal curve?",
            "What is the normal curve and what is its formula?",
            "What is the formula for the normal curve?",
            "the height of a normal curve",
            "the height of the normal curve",
        ),
    ] {
        db::query!(
            "UPDATE concepts SET title = CASE WHEN title = {old} THEN {title} ELSE title END,
                summary = replace(summary, {from}, {to}), updated_at = {now}
             WHERE slug = {slug}"
        )
        .update()
        .await?;
        db::query!(
            "UPDATE concept_pages p SET
                title = CASE WHEN p.title IS NULL OR p.title IN ({heading}, {old}) THEN {title} ELSE p.title END,
                draft_title = CASE WHEN p.draft_title IN ({heading}, {old}) THEN {title} ELSE p.draft_title END,
                updated_at = {now}
             FROM concepts c WHERE c.id = p.concept_id AND c.slug = {slug}"
        )
        .update()
        .await?;
    }

    for (slug, old, new) in [
        (
            "sampling-distribution",
            "What is a sampling distribution",
            "What is the sampling distribution",
        ),
        (
            "normal-distributions-in-nature",
            "follow a normal distribution?",
            "follow the normal distribution?",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET title = replace(b.title, {old}, {new}),
                draft_title = replace(b.draft_title, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = {slug}
               AND (strpos(b.title, {old}) > 0 OR strpos(b.draft_title, {old}) > 0)"
        )
        .update()
        .await?;
    }

    for (slug, old, new) in [
        (
            "sampling-distribution",
            "A sampling distribution is the distribution of some statistic (e.g., means, medians, standard deviations) for all possible samples drawn from a population of a certain size (e.g., 20 cats).",
            "The sampling distribution of a statistic describes how its value varies across all possible samples of a given size (e.g., 20 cats) from a population.",
        ),
        (
            "sampling-distribution",
            "Below, we generate a sampling distribution (it won't have all possible samples, but approximations are good enough). We do this by drawing",
            "Below, we approximate the sampling distribution by drawing",
        ),
        (
            "sampling-distribution",
            "approaches a normal curve",
            "approaches the normal curve",
        ),
        (
            "sampling-distribution",
            "in a normal distribution, the mean",
            "in the normal distribution, the mean",
        ),
        (
            "normal-distribution",
            "A **normal distribution** is",
            "The **normal distribution** is",
        ),
        (
            "t-distribution",
            "[standard normal distribution](/concepts/normal-curve/formula)",
            "[standard normal distribution](/concepts/normal-distribution/bell-curve)",
        ),
        (
            "linear-regression",
            "/concepts/sampling-distributions/averages#sample-size",
            "/concepts/sampling-distribution/sample-means#standard-error",
        ),
        (
            "interaction-effects",
            "/concepts/sampling-distributions/averages#square-root-rule",
            "/concepts/sampling-distribution/sample-means#standard-error",
        ),
        (
            "logit",
            "/concepts/sampling-distributions/averages#sample-size",
            "/concepts/sampling-distribution/sample-means#many-samples",
        ),
        (
            "logit",
            "](/concepts/odds-ratio-collapsibility)",
            "](/concepts/odds-ratio-collapsibility/trial)",
        ),
        (
            "marginalization",
            "](/concepts/odds-ratio-collapsibility)",
            "](/concepts/odds-ratio-collapsibility/trial)",
        ),
    ] {
        db::query!(
            "UPDATE content_blocks b SET body = replace(b.body, {old}, {new}),
                draft_body = replace(b.draft_body, {old}, {new}), updated_at = {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE b.concept_page_id = p.id AND c.slug = {slug}
               AND (strpos(b.body, {old}) > 0 OR strpos(b.draft_body, {old}) > 0)"
        )
        .update()
        .await?;
    }
    Ok(())
}
