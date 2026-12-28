use laravel::db::{self, Transaction, col, values};

const INTRO: &str = "In the real world, we usually don't know the population standard deviation, so we estimate it with the sample standard deviation. This introduces another source of sampling error, especially at small sample sizes.";

const SIMULATION: &str = "The simulation below shows what happens when we use the true standard error and the estimated standard error to standardize the same sample means from a heavily right-skewed population.";

const CONCLUSION: &str = "With small samples, we often miss the largest values in the population. When this happens, both the sample mean and the sample standard deviation tend to be low. Dividing a negative difference by a small estimated standard error pushes the test statistic farther below zero.

In this example, it takes even larger samples to approximate normality when we estimate the standard error. We explain how estimating the standard error affects the test statistic in [this walkthrough](/concepts/why-t).";

const SCAFFOLD: &str = r#":::details What happens when we also estimate the standard error?

In our [confidence interval example](/concepts/confidence-intervals#sampling-distribution), a few cats traveled much farther than the rest. We draw 100,000 samples from this population. With the true standard error, we can compare the standardized sample means to the standard normal distribution.

{{village}}

With the estimated standard error, we use the same samples to construct 95% confidence intervals. Small samples that miss the longest distances tend to have both a low mean and a small standard deviation. The resulting intervals can be too low and too narrow.

:::"#;

fn update_comparison(text: &str) -> String {
    // A new database still has the confidence interval example in a disclosure.
    let section = format!(
        "### What happens when we also estimate the standard error?\n\n{INTRO}\n\n{SIMULATION}\n\n{{{{village}}}}\n\n{CONCLUSION}"
    );
    text.replace(SCAFFOLD, &section)
        .replace(
            r#"The central limit theorem states that the sampling distribution of means from a population will approach normality as sample size increases. On this page, we explore how population shape affects the sample size requires for the sampling distribution to accurately approximate normality."#,
            r#"The central limit theorem states that when we draw independent observations from the same population with finite, positive variance, the distribution of standardized sample means approaches the standard normal distribution as sample size increases. On this page, we explore how population shape affects the sample size required for the sampling distribution to accurately approximate normality."#,
        )
        .replace(
            r#"smaller sample sizes more quickly approximate normality."#,
            r#"the sample mean is normally distributed at every sample size."#,
        )
        .replace(
            r#"This is because stochastic additive processes produce normal distributions."#,
            r#"Many small, independent random effects can add up to produce an approximately normal distribution."#,
        )
        .replace(
            r#"in the heavily skewed distributions, the sampling distribution itself remains heavily skewed until the sample size reaches 50. At this point,"#,
            r#"in the heavily skewed examples below, the sampling distribution is also skewed at small sample sizes. With samples of size 50,"#,
        )
        .replace(
            r#"Another feature of sampling to note is that the mean of the sampling distribution is an unbiased estimator of the population mean, even with the central limit theorem doesn't hold. This means that you can in good confidence report a sample mean estimate with small sample sizes from a skewed distribution, but one should stop there. Because the sampling distribution is not normal, the typical tools of statistical inference: confidence intervals, p-values, and so will not work correctly."#,
            r#"Another feature of sampling to note is that the sample mean is an unbiased estimator of the population mean whenever that mean exists and is finite. Even so, the mean of any one small sample can be far from the population mean. When the normal approximation is poor, confidence intervals and p-values that rely on it can be inaccurate."#,
        )
        .replace(
            r#"One will also note that despite the sampling distribution being skewed at small sample sizes, the proportion of cases falling with $\pm1.96$ z-scores of the mean still closely approximates the theoretical values in the standard normal curve. This again breaks tools of statistical inference, including both one and two-sided hypothesis tests."#,
            r#"With a heavy right skew and samples of size 5, close to 95% of the standardized sample means fall between $-1.96$ and $1.96$. Now look at each tail. How many fall below $-1.96$?

For a two-sided test using these cutoffs, we care about the total in both tails. For a one-sided test, we care about just one tail. Even when the total is close to 5%, the proportion in either tail can be far from 2.5%."#,
        )
        .replace(
            r#"the sampling distribution for small samples tend to reproduce the humps in the population distribution."#,
            r#"the sampling distribution for small samples can also have several humps."#,
        )
        .replace(
            r#"In the above example, we reach a normal approximation rather quickly."#,
            r#"With 25% working from home in the above example, we reach a normal approximation rather quickly."#,
        )
        .replace(
            r#"The probability of winning is low, 0.005%, but winners receive a million dollars."#,
            r#"Each day, everyone has an independent 0.005% chance of winning a million dollars."#,
        )
        .replace(
            r#"plot people's average earnings."#,
            r#"plot people's average daily earnings."#,
        )
        .replace(
            r#"Here, across a lifetime the distribution of earnings inches toward normality, but never reaches it."#,
            r#"At these odds, even after 80 years, we can still pick out the people who won zero, one, or two times."#,
        )
        .replace(
            r#"In the real world, we never know the population standard deviation and have to estimate from a sample. The nature of sampling error in variance estimation causes test statistics to depart from normality, more severely at small sample sizes."#,
            INTRO,
        )
        .replace(
            r#"The simulation below shows what happens in a skewed population when we know the true population standard deviation and when we don't."#,
            SIMULATION,
        )
        .replace(
            r#"Toggling between "True SE" and "Estimated SE", and moving across sample sizes, one will see that it takes even larger sample sizes to approximate normality. We explain why in this walkthrough."#,
            CONCLUSION,
        )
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
    let body = update_comparison(&current);
    let draft_body = draft.as_deref().map(update_comparison);
    if body == current && draft_body == draft {
        return Ok(());
    }
    db::table("content_blocks")
        .filter(col("id").eq(id))
        .update(values! {
            body: body, draft_body: draft_body, updated_at: laravel::now(),
        })
        .await?;
    Ok(())
}
