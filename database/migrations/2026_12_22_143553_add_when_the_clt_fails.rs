use laravel::db::{self, Json, Transaction, values};

const TITLE: &str = "When does the central limit theorem fail?";
const STEPS: &[(&str, &str, &str)] = &[
    (
        "Skewed populations",
        "How large a sample do we need?",
        r#"The [central limit theorem](/concepts/central-limit-theorem) tells us what happens to the distribution of standardized sample means as the sample size increases. It doesn’t tell us how large a sample we need for the normal approximation to be useful.

In our [confidence interval example](/concepts/confidence-intervals#sampling-distribution), we took repeated samples from a village of cats. A few cats traveled much farther than the rest. How well does the normal approximation work for this population?

We draw 100,000 samples. For each sample, we subtract the population mean from the sample mean and divide by the true standard error. If the normal approximation works well, about 2.5% of the results should fall below $-1.96$ and about 2.5% above $1.96$.

{{village}}

### What changes when we estimate the standard error?

Select **Estimated SE** to use the same samples to construct 95% confidence intervals. We now divide by the estimated standard error and compare the resulting test statistics with the [t-distribution](/concepts/why-t#sample-size).

Small samples that miss the longest distances tend to have both a low mean and a small standard deviation. The resulting intervals can be too low and too narrow. An interval misses the population mean whenever its test statistic falls outside the two critical values. Look at how often this happens in each direction.

### Can a sample of 1,000 still be too small?

Suppose an event occurs independently with probability 0.001 on each trial. We record a 1 when it occurs and a 0 otherwise. The sample mean is the proportion of trials in which the event occurs.

In 1,000 trials we expect one occurrence, but the probability of observing none is $0.999^{1000}$, or about 37%. Dividing each count by the sample size changes the scale but leaves the shape unchanged. Try increasing the number of trials and watch how closely the normal curve follows the [distribution of the count](/concepts/binomial-distribution).

{{rare}}

Both populations satisfy the assumptions of the classical central limit theorem. In both cases, drawing more samples of the same size gives us a more precise picture of the same sampling distribution. To improve the normal approximation, we need **more observations in each sample**."#,
    ),
    (
        "Heavy tails",
        "What if the population has no finite variance?",
        r#"The classical central limit theorem assumes that the population has a finite variance. The **Cauchy distribution** has neither a finite variance nor a population mean. Its center is the median.

We draw independent observations from a standard Cauchy distribution. Half of the observations fall between $-1$ and $1$. If we average 10,000 observations, how often does the sample mean fall in that same range?

{{cauchy}}

The mean of any number of independent standard Cauchy observations has exactly the same distribution as a single observation. An extreme value can shift the average substantially even in a very large sample.

That’s why the proportion stays close to 50% as we increase the sample size. The sample means never concentrate around zero. In this example, no sample size makes the normal approximation work."#,
    ),
    (
        "Dependent observations",
        "What if observations within a group are correlated?",
        r#"Suppose we sample 10 schools and measure 20 students in each school. We have 200 observations. How much more precise would our estimate of the mean be if we sampled twice as many students in the same schools? What if we sampled twice as many schools instead?

In our simulation, each score is the sum of a school effect shared by all students in the school and an individual effect. We draw the school and individual effects independently from normal distributions centered at zero. The population standard deviation of the scores is 1. Select **Account for groups** to see how the standard error changes.

{{groups}}

If we treat all $n$ observations as independent, we calculate the standard error as $1/\sqrt{n}$. When students in the same school have positively correlated scores, this calculation understates the variability of the sample mean.

Adding students to a school helps us estimate that school’s mean. **Adding schools gives us more independent observations of the school effect.**

:::details How do we calculate the standard error in this simulation?

We sample $g$ independent schools and $m$ students per school. The correlation between two scores in the same school is $\rho$. We assign variance $\rho$ to the school effect and $1-\rho$ to the individual effect.

Each school effect appears $m$ times. When we average the scores, we’re averaging $g$ independent school effects and $gm$ independent individual effects. Their variances add.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\rho}{g}+\frac{1-\rho}{gm}}$$

As we increase $m$ with $g$ held constant, the first term stays the same.

:::

Here the sample means follow a normal distribution at every sample size. We get the width of that distribution wrong if we ignore the dependence. Some versions of the central limit theorem allow for dependence, but we need to account for how we sampled the observations."#,
    ),
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let (section, previous) =
        db::query!("SELECT section_id, position FROM concepts WHERE slug = 'central-limit-theorem'")
            .select_one_as::<(i64, i32)>()
            .await?
            .ok_or_else(|| std::io::Error::other("Missing central limit theorem lesson"))?;
    db::query!("UPDATE concepts SET position = position + 1 WHERE position > {previous}")
        .update()
        .await?;
    let id: i64 = db::table("concepts")
        .insert_get_id(
            values! {
                slug: "when-the-clt-fails", title: TITLE,
                summary: "See how skewness, heavy tails, and dependence affect the sampling distribution of the mean.",
                section_id: section, position: previous + 1, simulations: Json(["examples"]),
                component: "Concepts/CentralLimitCases", level: "Intermediate",
                tags: Json(["distributions", "central-limit-theorem"]), prerequisites: Json(["central-limit-theorem"]),
                created_at: &now, updated_at: &now,
            },
            "id",
        )
        .await?;
    let page: i64 = db::table("concept_pages")
        .insert_get_id(
            values! {
                concept_id: id, slug: "examples", label: "Examples", title: TITLE, position: 0,
                has_draft: false, published_at: &now, created_at: &now, updated_at: &now,
            },
            "id",
        )
        .await?;
    for (index, &(label, title, body)) in STEPS.iter().enumerate() {
        db::table("content_blocks")
            .insert(values! {
                concept_page_id: page, block_key: format!("step-{}", index + 1), position: index as i32,
                label: label, title: title, body: body, slots: Json(crate::cms::extract_slots(body)),
                has_draft: false, created_at: &now, updated_at: &now,
            })
            .await?;
    }
    Ok(())
}
