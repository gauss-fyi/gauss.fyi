use laravel::db::{self, Json, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let Some(page_id) = db::query!(
        "SELECT p.id FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'"
    ).scalar::<i64>().await? else {
        return Ok(());
    };
    let now = laravel::now();
    db::query!(
        "UPDATE concepts SET position = CASE slug
            WHEN 'sampling-distribution' THEN 3
            WHEN 'sampling-distributions' THEN 90
            ELSE position + 1 END, updated_at = {now}
         WHERE (slug = 'sampling-distribution' AND position = 90)
            OR (slug = 'sampling-distributions' AND position = 7)
            OR (slug IN ('normal-curve','t-distribution','why-t','normal-distributions-in-nature') AND position BETWEEN 3 AND 6)"
    ).update().await?;
    db::table("concept_pages")
        .filter(col("id").eq(page_id) & col("has_draft").eq(false))
        .update(values!{ title: "What is a sampling distribution?", updated_at: laravel::now() })
        .await?;
    for &(key, label, title, body) in STEPS {
        db::table("content_blocks")
            .filter(col("concept_page_id").eq(page_id) & col("block_key").eq(key) & col("has_draft").eq(false))
            .update(values! {
                label: label, title: title, body: body,
                slots: Json(crate::cms::extract_slots(body)), updated_at: laravel::now(),
            }).await?;
    }
    Ok(())
}

const STEPS: &[(&str, &str, &str, &str)] = &[
    (
        "step-1", "Identify population", "How far do the cats in our village travel each day, on average?",
        r#"{{cat}}In [The Secret Life of the Cat](https://www.youtube.com/watch?v=boNpCtHgM8c), researchers fitted 50 cats in an English village with GPS collars [@catHorizon2013]. They tracked where the cats went and how they defended their territories.

Imagine a cat village of our own. All cats in this village roam outside. Some don't go far, while others routinely take long journeys.

Below, we simulate this population, recording the average distance a cat travels per day. You can edit the contour of the population by drawing any shape you want.

{{population}}

The above is our **population** of cats. It includes **all** cats in the village, so our mean and standard deviation are exact. In the next section we will draw samples from this population, which we can use to learn about the overall population of cats' travel habits."#,
    ),
    (
        "step-2", "Drawing a sample", "Drawing a sample of cats",
        r#"It is difficult to herd cats and GPS collars are expensive and invasive, so researchers who sought to study this village would find it impractical to track the paths of all the cats. Their next best option would be to take a random sample of cats and try to use that sample to draw conclusions about the village as a whole.

Click the "draw a sample" button below to draw samples of average daily travel distances at random from the population of cats. Try changing the sample size after drawing a few samples. Pay attention to how some samples are more accurate than others. This is a good way to build intuition around how sample size affects sampling error.

{{samples}}"#,
    ),
    (
        "step-3", "Sampling distribution", "What is a sampling distribution and how do we use it?",
        r#"A sampling distribution is the distribution of some statistic (e.g., means, medians, standard deviations) for all possible samples drawn from a population of a certain size (e.g., 20 cats). It is the foundation of frequentist statistical inference.

It's easier to understand if you see one. Below, we generate a sampling distribution (it won't have all possible samples, but approximations are good enough). We do this by drawing 10 million random samples from our population and plotting a statistic from them (e.g., means, medians).

Click draw samples. You can change the sample size for each run. You can also change the shape of the underlying population. Try a handful of sample sizes and population shapes and see what happens.

{{shape}}

You may have noticed that the sampling distribution of the mean looks bell-shaped, especially with larger samples. We'll discuss this on the next page."#,
    ),
    (
        "step-many-samples", "Drawing many samples", "What happens when we draw many samples?",
        r#"Instead of drawing a single sample, below we will draw multiple samples of the same size.

You can add samples of a specified size, one or many at a time. As you draw samples, we’ll plot each sample mean on a histogram. Alternatively, hit play to have the page draw samples for you. It starts slow and speeds up as it goes.

{{samples}}

Regardless of the sample size or the shape of the population distribution, the average of the sample means converges to the population mean as we draw more samples. The average of the sample variances calculated using $n-1$ converges to the population variance, but averaging sample standard deviations can underestimate the population standard deviation.

As we draw more samples of the same size, the histogram of sample means approaches the **sampling distribution of the mean**. We can have sampling distributions for any statistic, including the mean and standard deviation, but also the median, minimum, maximum, and so on.

Sampling distributions have many useful properties for statistical inference, which we will begin to explore on the next page."#,
    ),
    (
        "step-normal-approximation", "The normal approximation", "How closely do sample means follow the normal curve?",
        r#"With large enough samples, the sampling distribution of the mean approximates the normal curve. That’s what makes the normal curve so useful for statistical inference.

Below we plot the normal curve and draw a histogram of 10,000 sample means underneath it. We keep the x-axes fixed across all sample sizes.

{{shape}}

### Larger sample sizes generate a narrower sampling distribution

{{sampleSizes}}

The larger the sample, the narrower the sampling distribution, and vice versa. This is why larger samples are desirable for statistical inference. Narrower sampling distributions have less uncertainty.

### Larger sample sizes have smaller standard deviations

{{standardDeviations}}

### Different population shapes can give us bell-shaped sampling distributions

{{populationShapes}}

For all four populations, the sample means form a bell shape. With independent draws and finite population variance, the sampling distribution of the mean approaches a normal curve as the sample size increases. How large a sample we need depends on the shape of the population.

### Quirks of measurement scales can break the normal approximation, especially with small samples

There are situations where sampling distributions may not be fully normal. If you click "include indoor cats" above, the population will include many near-0 values to account for cats who stay inside all day. In this case, the measurement scale has a floor (0 miles) and a process (keeping cats indoors) that produces mean values near that floor.

This can break the normal approximation, especially for small sample sizes. We reproduce a couple examples below.

{{smallSamples}}

You can see that with samples of size 5, the normal curve does not map on to the sampling distribution well. If you look closely, you may even notice that for samples of size 10, the mean and mode are still not the same (in a normal distribution, the mean, median, and mode are equal).

However, even with samples of size 10, the normal approximation is already pretty close. And even if the normal approximation breaks, which can matter for inference, the sample means are still unbiased. With many draws, the average sample mean will still converge to the population mean, even if the sampling distribution is non-normal.

For the above reason, in practice this is typically not a problem. It's rare to sample only 5 or 10 cases, although it happens sometimes, for example when studying rare diseases. The best way to figure out whether this would be an issue is to simulate data, like we have done here."#,
    ),
    (
        "step-quantifying-uncertainty", "Quantifying uncertainty", "Quantifying uncertainty using the normal curve and the standard error",
        r#"When the sampling distribution of the mean is approximately normal, we can use the normal curve to quantify the uncertainty around a sample mean.

For example, **how often does a sample mean fall within one standard error of the population mean?**

Recall that about 68% of the probability mass under the normal curve falls within one standard deviation of the mean.

The sampling distribution of the mean is centered on the population mean, and its standard deviation is the standard error. So we expect about 68% of sample means to fall within one standard error of the population mean.

{{ranges}}

Similarly, we expect about 95% of sample means to fall within two standard errors of the population mean.

If we express the sample means as percentiles, we can infer what percent of sample means would fall in any specific range of probabilities. For example, the middle 95% of sample means fall between the 2.5th and 97.5th percentiles.

### How close is the normal approximation in our simulation?

Just to spot-check these claims, let's look at our 10,000 simulated sample means and see what percentage fall within 1, 2, and 2.576 standard errors of the population mean.

{{coverage}}

### Estimating the standard error from one sample

In practice, we usually don’t know the population mean or standard deviation. We draw a random sample from a population in order to estimate these quantities. With a simple random sample, the sample mean is an unbiased estimate of the population mean.

Even so, the mean of any one sample can differ substantially from the population mean. We call that difference **sampling error**.

Let's walk through how we can quantify uncertainty using the normal curve and the standard error.

### Step 1: Draw a sample

{{samples}}

### Step 2: Calculate the sample mean and standard deviation

{{statistics}}

When we calculate the sample standard deviation, we divide the sum of squared deviations from the sample mean by $n-1$ before taking the square root. [See why here.](/concepts/degrees-of-freedom/free-values#variance-bias)

### Step 3: Estimate the standard error

We use the sample standard deviation $s$ in place of the population standard deviation $\sigma$.

{{standardError}}

### Step 4: Draw the normal curve using the sample mean and estimated standard error

We don’t know the population mean, so we center the curve on our best estimate of it, the sample mean. The standard error determines the width of this curve.

{{estimatedCurve}}

### Step 5: Estimate the proportion of sample means within each range

{{proportions}}"#,
    ),
    (
        "step-standard-error", "Standard error", "The standard error is the standard deviation of the sampling distribution",
        r#"On the last page, we showed how larger sample sizes produce smaller standard deviations of the sampling distribution.

The standard deviation of the sampling distribution is called the **standard error**. The standard error, often abbreviated *SE*, is the backbone of frequentist statistical inference because it quantifies the uncertainty in an estimate due to sampling.

To get the standard error of the mean, we divide $\sigma$ by the square root of the number of cats in each sample.

$$SE = \frac{\sigma}{\sqrt{n}}$$

{{samples}}

{{population}}

### Calculating the standard error

The standard deviation of the distances traveled by all the cats in our simulated village is **{{populationSD}}**. With {{catsPerSample}} per sample, we can use the formula above to calculate the standard error.

{{seCalculation}}

The standard deviation of the {{drawCount}} simulated sample means is **{{simulatedSD}}**. The two values differ by only **{{difference}}**.

Click **Redraw** to draw new samples. Notice how closely the simulated standard deviation tracks the calculated standard error.

:::details Why do we divide the SD by the square root of the sample size?

Because we sample the cats independently, the variance of the sum of their distances is the sum of their variances. Each distance has variance $\sigma^2$, so the sum has variance $n\times\sigma^2$.

To calculate the mean of a sample, we divide the sum of the distances travelled by $n$. The corresponding calculation for the variance has to divide by $n^2$.

$$\mathrm{Var}(\bar X)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}{n}$$

The standard error is the square root of the variance.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt n}$$

:::

### Relationship between sample size and standard error

Each time we quadruple the number of cats in a sample, the standard error halves.

{{fourfold}}

Why is this? To calculate the SE, we divide the population standard deviation by the square root of the sample size. Going from 25 to 100 to 400 cats doubles the divisor each time, from 5 to 10 to 20.

$$\mathrm{SE}(\bar x)=\frac{\sigma}{\sqrt{n}} \qquad \frac{\sigma}{\sqrt{4n}}=\frac{\sigma}{2\sqrt{n}}$$

Put another way:

$$\frac{1}{2} \times SE = \sqrt{\frac{1}{4}}\times\frac{\sigma}{\sqrt{n}} = \frac{\sigma}{\sqrt{4n}}=\frac{\sigma}{2\sqrt{n}}$$"#,
    ),
];
