use laravel::db::{self, Transaction};

const INITIAL: &str = r#"{{cat}}In our walkthrough on [p-values](/concepts/p-values), we asked whether the cats in our village travel an average of {{mean}} per day. Let’s test the same hypotheses again."#;

const EDITED: &str = "{{cat}} In our walkthrough on the sampling distributions, confidence intervals, and [p-values](/concepts/p-values), we  \nhave used the a simulated village of cats, where we measure how far each travels in any one day. The example is based upon [[ nova doc link ]].\n\nIn the p-values walkthrough, we used null hypothesis significance testing (NHST) to test whether a sample provided enough evidence to reject the hypothesis that cats travelled {{mean}} per day on average. We will use this same hypotheses here to illustrate why we use the t-distribution when making inferences about sample means:";

const INTRO: &str = r#"{{cat}} In our walkthroughs on [sampling distributions](/concepts/sampling-distribution/sample-means), [confidence intervals](/concepts/confidence-intervals), and [p-values](/concepts/p-values), we have used a simulated village of cats, where we measure how far each travels in any one day. The example is based upon [NOVA’s *Cat Tales*](https://www.youtube.com/watch?v=8ImtbHTX9gc).

In the p-values walkthrough, we used null hypothesis significance testing (NHST) to test whether a sample provided enough evidence to reject the hypothesis that cats travelled {{mean}} per day on average. We will use these same hypotheses here to illustrate why we use the [t-distribution](/concepts/t-distribution) when making inferences about sample means:"#;

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    db::query!(
        "UPDATE content_blocks b SET
            body = replace(replace(replace(b.body, {INITIAL}, {INTRO}), {EDITED}, {INTRO}),
                           'a simulated populations', 'a simulated population'),
            updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'why-t-draft' AND p.slug = 'sampling-error'
         AND b.block_key = 'step-1' AND NOT b.has_draft AND NOT p.has_draft
         AND (starts_with(b.body, {INITIAL}) OR starts_with(b.body, {EDITED}))"
    )
    .update()
    .await?;
    Ok(())
}
