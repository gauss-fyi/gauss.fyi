use laravel::db::{self, Json, Transaction};

// Only replace the versions reviewed for this release. Leave subsequent CMS edits and drafts alone.
pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    for (concept, page, key, previous, label, title, body) in [
        (
            "central-limit-theorem",
            "sample-means",
            "step-1",
            "53a3bd7b55a6881714e9a977f15a78fe",
            "What is the CLT?",
            "What is the Central Limit Theorem?",
            concat!(
                r##"The Central Limit Theorem is a foundational concept in statistical inference. It helps explain why we can use the normal distribution to make inferences about a population mean. In plain English, here’s what it says.

1. If we take **repeated random samples** of the same size from a population,
2. and the observations in each sample are **independent**,
3. the distribution of the **standardized sample means**
4. approaches the **standard normal distribution** as the **sample size increases**.
5. This holds for populations of **any shape**,
6. as long as the population has **finite, nonzero variance**.

Below, we use simulation to demonstrate the central limit theorem and how it works.

### Draw a population of any shape

Draw or pick a population shape below.

{{population}}

### Take repeated random samples of the same size

Select a sample size and how many repeated samples to take."##,
                " \n",
                r##"
{{samples}}

These repeated samples form a **sampling distribution,** which is a distribution of all possible samples from a specific population."##,
                " \n",
                r##"
### Calculate their means

We add up the observations in each sample and divide by the sample size $n$ to calculate each sample's mean. By convention, the sample mean is call "x-bar" or $\bar{x}$.

{{means}}

Note that the central limit theorem applies not just to the means of a variable across samples, but also to the samples' sums. This is because the mean is just the sums divided by the sample size, which is a constant.

### Standardize the sample means

We know the population standard deviation $\sigma$ because we simulated the population. We can use it to calculate the [standard error](/concepts/sampling-distribution/sample-means#standard-error), which is the standard deviation of the sampling distribution of the mean.

{{standardError}}

To standardize each sample mean, we subtract the population mean $\mu$ and divide by the standard error. The result tells us how many standard errors the sample mean is above or below the population mean $\mu$.

{{standardize}}

Subtracting $\mu$ centers the distribution of sample means at zero. Dividing by its standard deviation gives it a standard deviation of one.

$$\operatorname{E}(Z) = \frac{\mu-\mu}{\sigma/\sqrt{n}} = 0$$

$$\operatorname{SD}(Z) = \frac{\operatorname{SD}(\bar X)}{\sigma/\sqrt{n}} = \frac{\sigma/\sqrt{n}}{\sigma/\sqrt{n}} = 1$$

Standardizing is a useful operation in many contexts, including constructing confidence intervals and calculating p-values.

### Plot the standardized sample means

Click Plot below to view all our sample means. We'll draw them slow at first and then faster, which helps you see how what first looks like random noise takes on the shape of the normal curve.

{{plot}}

Click the button below to show the [standard normal curve](/concepts/normal-distribution).

{{compare}}

If the standard normal curve does not map onto the distribution, try increasing the sample size or changing the population shape.  Experimenting with different population shapes and sample sizes can help you see how well the **sampling distribution** approximates the normal curve under different conditions.

Remember, the central limit theorem states that the sampling distribution will approach normality as sample size increases; how quickly this happens depends on the population shape.

On the next page, we will explore the role of sample size."##,
            ),
        ),
        (
            "central-limit-theorem",
            "sample-means",
            "step-2",
            "91c889bfff431adf28fd3f46a9eaae9f",
            "Population shape & N",
            "Relationship between population shape and sample size",
            concat!(
                r##"On this page, we explore how population shape affects the sample size required for the sampling distribution to accurately approximate normality.

### Normally distributed populations

It is a common misunderstanding that the central limit theorem requires the population to be normally distributed. It does not. However, when a population *is* normally distributed, the sample means are normally distributed for every sample size.

Below, we simulate a normally distributed population. By default, we show the sampling distribution 1,000 samples of size 1.

With sample of size 1, the mean of each sample is equal to the the value of each draw. Therefore, plotting 10,000 sample means of size 1 is the same as just taking one sample of 10,000 and plotting the values of each draw in the sample.

Starting with samples of size 1 is useful because we can see that when populations are normally distributed, random samples themselves will be normally distributed, and so not only will the sample means be normally distributed, so will the values of samples."##,
                " \n",
                r##"
{{normal}}

One way to check how well the sampling distribution approximates the normal distribution is to see, after standardizing, how many of the samples means we observe fall between $\pm$ 1.96 standard deviations on the standard normal curve. With a normally distributed population, about 95% of samples means fall within $\pm 1.96$  standard deviations on the standard normal curve, regardless of the sample size. In this example, about 95% of sample means fall within the $\pm 1.96$  standard deviations.

Normally distributed populations show up in nature frequently. Many small, independent random effects can add up to produce an approximately normal distribution. For example, heights tend to be normally distributed because they are the result of many small genetic differences which each push height up or down by a small, random amount. Read more about this phenomen here.

### Skewed populations

When populations are skewed, it takes larger samples for the sampling distribution to approximate normality. For example, in the heavily skewed examples below, the sampling distribution is also skewed at small sample sizes. With samples of size 50, the sampling distribution is still not a perfect fit, but is much closer to normality. At 1000, the sampling distribution closely approximates the normal curve.

{{skewed}}

In the history of statistical education, folk wisdom that samples should be at least 30 or sometimes 50 has persisted, despite no general principle justifying the rule of thumb. One hypothesis is that perhaps these suggestions derive from the dynamics illustrated here.

Another feature of sampling to note is that the sample mean is an unbiased estimator of the population mean, even when the sampling distribution is skewed. This assumes the population mean exists and is finite. The mean of any one small sample can still be far from the population mean.

With a heavy right skew and samples of size 5, close to 95% of the standardized sample means fall between $-1.96$ and $1.96$. But if we examine each tail separately, we see that none fall below $-1.96$. All of the sample means outside this range fall above $1.96$.

For this reason, one-sided tests that rely on the normal approximation are especially vulnerable to this problem. We’d expect 2.5% in each tail. In this example, we get about 5% in one tail and 0% in the other.

Skewed distributions are common in nature and the social world. For example, the distribution of incomes tends to be heavily right skewed with a bunching effect near 0. In general, situations where there are floor effects on one side of a measure where the other side is unbounded will often result in skewed distributions.

### Lumpy populations

With "lumpy" distributions, the most basic case being a bimodal distribution, the sampling distribution for small samples can also have several humps. However, as sample sizes increase, the lumps even out and the sampling distribution approximates normality.

{{bimodal}}

Bimodal distributions are common when there are categories in a population that cause the mean of the distribution to shift a roughly fixed amount. Common examples include measures with sex differences, such as heights or measures of strength/speed. Note that in these distributions, there is still often substantial overlap.

### Zero-inflated populations

Many measured are "zero-inflated." This often happens when some external force constrains a measure to zero, but when that force is removed the rest of the data spreads out more naturally. Consider the distance travelled from home for workers. Many people work from home, and so they do not travel at all. On the other hand, those who do not work from home usually travel distances a right skew. A study on how far workers commute would likely be zero-inflated. Such a population is reproduced below.

{{commute}}

With 25% working from home in the above example, we reach a normal approximation rather quickly. Regardless of sample size, we expect 25% of the people in a sample to work from home. With larger samples, the proportion tends to be closer to 25%. Even with samples of size 5, the probability that everyone in a sample works from home is only $0.25^5$, or about 0.1%.

### A binomial process

Let's last consider an extreme example. Suppose there is a lottery that everyone is entered into every day for their entire life. Each day, everyone has an independent 0.005% chance of winning a million dollars. Below we simulate this experiment for a population of 1 million people and plot people's average daily earnings.

{{rare}}

Here, across a lifetime the distribution of earnings inches toward normality, but never reaches it."##,
                " \n",
                r##"
### What happens when we also estimate the standard error?

In the real world, we usually don't know the population standard deviation, so we estimate it with the sample standard deviation. This introduces another source of sampling error, especially at small sample sizes."##,
                " \n",
                r##"
The simulation below shows what happens when we use the estimated standard error to standardize the same sample means from a heavily right-skewed population.

{{village}}

In this example, it takes larger samples for the distribution of test statistics to approximate normality when we estimate the standard error. With small samples, the direction of the skew actually reverses. The population is right-skewed, but the distribution of test statistics using the estimated standard error is left-skewed.

You can see the impact by examining the proportion of cases between $-1.96$ and $1.96$. With samples of size 5, close to 95% of cases fall within these boundaries when we use the true SE. When we use the estimated SE, many more cases fall below $-1.96$.

With small samples from this heavily right-skewed population, sampling error causes us to underestimate the population variance much more frequently than we overestimate it. The less frequent overestimates are large enough to balance out the underestimates on average. This is how the sample variance $s^2$ can be an unbiased estimator of the population variance even when most estimates are too low.

With small samples, we frequently miss the largest values in the population. When this happens, we tend to underestimate both the population mean and the population standard deviation. Consequently, we divide a negative difference by an underestimated standard error, exaggerating the magnitude of our test statistic.

The t-distribution accounts for the uncertainty introduced by estimating the standard error, but it doesn't fully correct for the skew in this example. We explain how estimating the standard error affects the test statistic in [this walkthrough](/concepts/why-t).

On the next page, we discuss why the central limit theorem explicitly targets the standard normal curve."##,
            ),
        ),
        (
            "central-limit-theorem",
            "sample-means",
            "step-4",
            "85621f872ea2ac856bb2ad79f294fe7f",
            "Why standard normal?",
            "Why do we standardize the sample means?",
            r##"With large enough samples, the sampling distribution of the unstandardized means is approximately normal. Why then do we define the central limit theorem in terms of the standard normal distribution?

Below, we simulate 1,000,000 independent sample means drawn from a population of uniformly distributed values between 0 and 100. We start with a sample size of 5, working up to 100 million. The population mean is 50, and the population standard deviation is $100/\sqrt{12}$, or about 28.87.

The top graph shows the sample means in their original units. The bottom graph shows the same sample means after we standardize them.

{{raw}}

As the sample size increases and the standard error decreases, the sampling distribution of unstandardized means becomes more and more peaked, approaching what looks like a vertical line at the population mean. The sampling distribution of standardized means however has the same standard deviation at every sample size, so this doesn't happen.

The above simulation illustrates why the definition restricts itself to the standard normal curve: as sample sizes increase toward infinity, variance of unstandardized collapses in on 0.

### Variance collapses as sample sizes increase toward infinity

Remember, for independent observations from the same population, the variance of the sample mean is

$$\operatorname{Var}(\bar X)=\frac{\sigma^2}{n}.$$

The standard error is the square root of that variance.

$$\mathrm{SE}=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt n}.$$

As $n$ approaches infinity, the standard error converges to zero because the sampling distribution converges to a single point. A single point has no variance.

### Why variance collapse does not happen on the standard normal curve

To standardize the sample means in the bottom figure above, we subtract the population mean from each sample mean and divide by the standard error.

$$z=\frac{\bar x-\mu}{\sigma/\sqrt n}.$$

At every sample size, the distribution of standardized sample means has a mean of 0 and a standard deviation of 1. Subtracting the population mean leaves the standard deviation unchanged. Dividing by the standard error then gives us

$$\operatorname{SD}(Z)=\frac{\operatorname{SD}(\bar X)}{\sigma/\sqrt n}=\frac{\sigma/\sqrt n}{\sigma/\sqrt n}=1.$$

As the sample size increases, its shape approaches that of the [standard normal distribution](/concepts/normal-distribution). This gives us a single normal curve to use for statistical inference across different sample sizes.

On the next page, we discuss a related topic: why the central limit theorem requires positive, finite variance."##,
        ),
        (
            "central-limit-theorem",
            "sample-means",
            "step-5",
            "7840a286884464d416e7e92c75099c14",
            "Why finite variance?",
            "Why does the Central Limit Theorem require finite variance?",
            r##"For independent observations from the same population with finite variance, the variance of the sample mean is

$$\operatorname{Var}(\bar X)=\frac{\sigma^2}{n}.$$

{{variance}}

For example, if the sample size increases by four-fold, the standard error falls by half. If the population variance is infinite, the variance of the sample mean is infinite for every finite sample size. We have no finite standard error to divide by, so we can’t standardize the sample means as we did on the previous page."##,
        ),
        (
            "central-limit-theorem",
            "sample-means",
            "step-6",
            "e5f960cade97233d78c02c11bd4f78a1",
            "Dependent observations",
            "What if observations within a group are correlated?",
            r##"Suppose we sample 10 schools with 20 students in each school. This gives us 200 observations where students are nested in schools. We will make each student's score the sum of a school effect shared by all students in the school and an individual effect. Thus, students score is partially attributed to the school they are nested in; this violates independence.

We draw the school and individual effects independently from normal distributions with means of 0. If the correlation between two students’ scores in the same school is $\rho$, the school effect has variance $\rho$ and the individual effect has variance $1-\rho$. The two variances add up to 1, so the standard deviation of the scores is 1.

Click **Account for groups** below see what happens to the standard error.

{{groups}}

If we treat all $n$ observations as independent, we calculate the standard error as $1/\sqrt{n}$.

However, this is incorrect when students in the same school have correlated scores. In our simulation, the school effect induces this correlation. Specifically, when there is positive within-school correlation, we will understate the variability of the sample mean.

Here the sample means follow a normal distribution at every sample size, but we still incorrectly underestimate our standard errors if we ignore the dependence within clusters. This is a primary motivation of multilevel models."##,
        ),
        (
            "confidence-intervals",
            "mean",
            "step-3",
            "4fbafe9b7b76c0063589aa90f3794f5d",
            "Constructing intervals",
            "Using the standard error of a sample to construct confidence intervals",
            concat!(
                r##"On the [last page](/concepts/confidence-intervals#interval-properties), we simulated the process of constructing confidence intervals to show how the process works and that in fact about 95% of simulated intervals contained the true population mean.

Below, we walk through how to construct these intervals by hand.

### Take a sample to estimate the population mean and standard deviation

If we take a random sample from a population, we can estimate the population mean and standard deviation using the sample. Click "Draw Sample" below to draw a sample of size {{sampleSize}} from our population. We will use this sample size to calculate [degrees of freedom](/concepts/degrees-of-freedom/free-values) for the t-distribution throughout this page.

{{sample}}

{{statistics}}

### Estimate the standard deviation of the sampling distribution, or standard error

If we want to create a confidence interval, we need the standard deviation of the **sampling distribution** of the mean. We can estimate the standard error by dividing our sample SD by the square root of the sample size.

{{standardError}}

:::details Why do we divide the SD by the square root of the sample size?

Because we sample the cats independently, each distance measured has variance $\sigma^2$. Therefore, the sum has variance $n\sigma^2$.

$$\mathrm{Var}\left(\sum_{i=1}^{n} X_i\right)=\sum_{i=1}^{n}\mathrm{Var}(X_i)=n\sigma^2$$
"##,
                " \n",
                r##"We then divide the sum of the distances travelled by $n$ to calculate the mean. This shrinks the spread by a factor of $n$. Since variance is measured in squared units, the variance thus srhinks by a factor of $n^2$.

$$\mathrm{Var}(\bar X)=\mathrm{Var}\left(\frac{1}{n}\sum_{i=1}^{n} X_i\right)=\frac{1}{n^2}\,\mathrm{Var}\left(\sum_{i=1}^{n} X_i\right)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}{n}$$

The standard error is the square root of the variance.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt{n}}$$

:::

### Student’s t-distribution

Because we estimated the population standard deviation from our sample, we use [Student’s $t$-distribution](/concepts/t-distribution) with $n-1$ degrees of freedom to account for that extra uncertainty.

The values on the horizontal axis are $t$-scores. They tell us how many estimated standard errors the sample mean is above or below the population mean.

{{studentReference}}

With {{df}} degrees of freedom, **{{withinTwo}}** of the area under the curve falls between $-2$ and $2$.

By convention, people tend to report confidence intervals with round numbers, most commonly 95%. This requires calculating the lower and upper boundary using the t-distribution.

### Use the standard error to find the lower and upper boundaries

With {{df}} degrees of freedom, the critical value $t^*$ for a {{level}}% confidence interval is **{{criticalValue}}**. We identify interval boundaries $\pm${{criticalValue}} estimated standard errors on either side of our sample mean, {{sampleMean}}.

{{estimatedCurve}}

{{confidenceLevel}}

{{calculation}}

Here, the {{level}}% confidence interval is ({{lowerBound}}, {{upperBound}}).

:::details What happens when a sample is not random?

Confidence intervals quantify uncertainty from sampling error, but they tell us nothing about bias.

In our simulation, every cat has an equal probability of selection on each draw. If some members of a population have a higher probability of being selected than others, the sample mean can be biased. For example, if we’re more likely to spot cats that travel farther, we may overestimate how far the average cat travels. Large sample sizes do not fix this issue. They just provide narrower intervals around a biased mean.

:::

### Interpretation

Confidence intervals are often misinterpreted. We don’t mean that there’s a {{level}}% chance that the population mean falls between {{lowerBound}} and {{upperBound}}. The population mean is fixed and we do not know what it is."##,
                " \n",
                r##"
Confidence intervals instead tell us about a process: if we repeatedly drew random samples of size {{sampleSize}} from the population and constructed a confidence interval the same way each time, we’d expect about {{level}}% of those intervals to contain the population mean.

As we saw on the [last page](/concepts/confidence-intervals#interval-properties), the actual coverage depends on the population and the sample size.

If you think this is a strange way to describe evidence, it is."##,
            ),
        ),
        (
            "correlation",
            "pearson",
            "step-1",
            "597b840f29c33eb2a5e0d3931919e9c2",
            "What is correlation?",
            "What is correlation?",
            r##"Two variables are correlated when they covary, or "move together" in a systematic way. Correlations can be strong or weak.

The **direction** of a correlation tells you how two variables move together. *Positive* correlation is when one variable goes up and the other also goes up. *Negative* correlation is when one variable goes up and the other goes down.

Correlations can be **strong** or **weak**. *Strongly correlated* variables move together tightly. *Weakly correlated* ones move together weakly. Just because a correlation is weak does not mean it is not real; many things in nature are weakly correlated.

### Measures of correlation

There are several measures of correlation, driven mostly by how the two variables are measured.

For example, the correlation of two **continuous** variables is typically measured using Pearson’s $r$, which measures the **direction and strength** of a **linear relationship**. Sometimes people use **Spearman's rank correlation** when the relationship is monotonic but not linear.

Measures of correlation for **categorical variables** also exist. For example, $\phi$ (Phi) measures the correlation between two binary variables; it is just a special case of Pearson's $r$. Another common measure of categorical variables is *Cramer's $V$*.

### Example: Pearson's $r$

The below plot shows the relationship between how many hours a cat sleeps on average and its weight. Pearson's $r$ is bounded between -1 and 1. $0$ means no linear relationship.

{{plot}}

You can use the buttons above to change the direction of the relationship. You can also click from one point to another to draw a line between those points. You can adjust the strength using the slider or by clicking and dragging the cats to move together more tightly or loosely.

When sleep time increases with weight, $r$ is positive. Conversely, if sleep decreases and weight still goes up, $r$ is negative. The points will resemble a straight line the closer  $r$ is to $1$ or $-1$. When $r$ is $-1$ or $1$, the points will lie perfectly on a line.

On the upcoming pages, we will show you the math for common measures of association."##,
        ),
        (
            "correlation",
            "pearson",
            "step-3",
            "ee808931cb37aecd1c8c8111a86e647f",
            "Spearman’s rho",
            "Spearman’s $\\rho$",
            r##"Spearman's $\rho$ is the same thing as Pearson's $r$, but instead of using the values of each unit (e.g., a cat’s weight, how much they sleep), we convert the values to their *ranks* in the dataset.

This is useful in a few situations. If the relationship is curved but consistently increases or decreases, it can be a better measure of association. It also works if your data are ordinal, such as with rating scales (rate your pain 0-10) or Likert scales (1 = strongly disagree, 5 = strongly agree).

To calculate **Spearman’s rank correlation** $\rho$, we first rank the cat weights from lightest to heaviest. We then rank the sleep times from shortest to longest. When two pairs are equal, or tied, they receives the midpoint. For example, if two points were tied for second and third place, they would each be scored $2.5$.

Click "Curved" below to see how non-linear data can have a perfect Spearman's $\rho$ of 1 with a lower Pearson's $r$. Click "Ties" to introduce ties; then look at how they're recorded in the data table.

{{plot}}

{{rankCalculation}}

We then calculate [Pearson’s $r$](/concepts/correlation#pearsons-r) on the ranks $R_x$ and $R_y$.

$$\rho=\frac{\operatorname{Cov}(R_x,R_y)}{\operatorname{SD}(R_x)\operatorname{SD}(R_y)}$$

Try the curved example. How far can you move the highest point down before its rank changes?"##,
        ),
        (
            "correlation",
            "pearson",
            "step-4",
            "808de0b81557247f4cec84ec9df33406",
            "Phi",
            "Phi ($\\phi$)",
            r##"Variables are not always numeric; often they are categories. We can still calculate measures of association for categorical variables.

The most simple and most common categorical variables have only two categories, often referred to as binary variables, typically coded as $0$ or $1$. The association between two binary variables can be measured with Phi, or $\phi$.

Like Spearman's $\rho$, Phi $\phi$ is a special case of Pearson's $r$. The math is the same, but all the values are 0 or 1.

For example, what if we wanted to see if cat owners who allow their cats to go outside are more likely to have their cats spayed or neutered?

{{cats}}

Pearson’s $r$ is equivalent to the **phi coefficient** $\phi$ when all values are binary, i.e., 0 or 1.

Phi measures how much the counts we **observe** differ from their **expected** value, assuming the two variables were independent. The sign indicates the direction of the association.

{{counts}}

The row and column totals are the **marginal totals**. To find the expected count for cell $a$, we multiply its row total by its column total and divide by the total number of cats.

{{expectedA}}

We can calculate $\phi$ directly using the values of $a$, $b$, $c$, and $d$ from a two-by-two table.

$$\phi=\frac{ad-bc}{\sqrt{(a+b)(c+d)(a+c)(b+d)}}$$

{{phiCalculation}}

* Click "Reverse 0 and 1" to reverse the codes for one variable. The sign of $\phi$ changes but the association stays the same.
* Click "Phi = 0" to remove the association. Notice how observed always equals expected.
* Click "Phi = 1" to introduce perfect association. Notice how two "kitty-corner" or diagonally opposite cells will always have 0 observed values, maximally defying their expectation."##,
        ),
        (
            "correlation",
            "pearson",
            "step-5",
            "a2cac9af3e4aedf9cea97f50e84a7618",
            "Cramér’s V",
            "Cramér’s $V$",
            r##"Not all categorical measures are binary. What if our nominal variables have more than two categories? Cramér’s $V$ is a generalization of the Phi coefficient from binary variables to nominal variables with any number of categories.

Suppose we refined our measurement of whether cats are indoor or outdoor cats to be more specific: all indoor, all outdoor, or cats who spend time both indoors and outdoors.

{{cats}}

**Cramér’s V** measures the strength of the association on a scale from $0$ to $1$. In a two-by-two contingency table, $V$ is equal to $|\phi|$. When we have more than two columns, we can still calculate $V$.

{{split}}

### How to Calculate Cramér’s $V$

If the variables were independent, the expected values in each column will match the observed ones. In this case, the expected count is $E$ for each cell. Below you can compare $E$ with the observed counts, denoted $O$.

$$E=\frac{\text{row total}\times\text{column total}}{n}$$

For each cell, we square the difference between the observed and expected counts and divide by the expected count. Then we add up the results.

{{chiSquare}}

You might recognize this sum as the **chi-square statistic** ($\chi^2$).

To calculate Cramér’s $V$, we use the number of cats $n$, the number of rows $R$, and the number of columns $C$. The $\min$ in the formula means we use the smaller of $R-1$ and $C-1$.

$$V=\sqrt{\frac{\chi^2}{n\min(R-1,C-1)}}$$

{{cramersV}}"##,
        ),
        (
            "correlation",
            "pearson",
            "step-6",
            "4c539f57f252ee0a8392ba2333647db1",
            "Other methods",
            "Other measures of association",
            r##"### Two continuous measures

- [Kendall’s tau](https://en.wikipedia.org/wiki/Kendall_rank_correlation_coefficient) compares two rankings by counting how often pairs of observations are in the same opposite order.
- A [partial correlation](https://en.wikipedia.org/wiki/Partial_correlation) measures the linear relationship between two variables when holding another constant.
- [Intraclass correlation](https://en.wikipedia.org/wiki/Intraclass_correlation) can assess how closely raters agree (e.g., two judges rating the same piece of art).
- [Distance correlation](https://en.wikipedia.org/wiki/Distance_correlation) can detect nonlinear relationships that Pearson’s $r$ might miss.

### Two categorical measures

- [Goodman and Kruskal’s gamma](https://en.wikipedia.org/wiki/Goodman_and_Kruskal%27s_gamma) measures how two ordinal variables covary.
- [Polychoric correlation](https://en.wikipedia.org/wiki/Polychoric_correlation) estimates the correlation between two continuous variables measured as ordered categories.

### One continuous and one categorical measure

- [Point-biserial correlation](https://en.wikipedia.org/wiki/Point-biserial_correlation_coefficient) measures the correlation between a binary variable and a continuous variable.
- [Correlation ratio](https://en.wikipedia.org/wiki/Correlation_ratio) measures how much group means differ relative to the overall spread of a continuous variable."##,
        ),
        (
            "degrees-of-freedom",
            "free-values",
            "variance-bias",
            "1b5a181b87b56864cdf258088191e0ea",
            "Variance bias",
            "Bias in the sample variance",
            concat!(
                r##"When working with sample data, we often want to do more than estimate a population mean. We also want to quantify the uncertainty in our estimate, whether it’s a sample mean, a regression coefficient, or some other statistic.

To construct a confidence interval, for example, we typically use the standard deviation of the sampling distribution of our statistic, often just called the **standard error**.

For a sample mean, we estimate the standard error as

{{standardError}}

As you can see, this calculation depends on the sample standard deviation. **Standard deviations are foundational to much of statistical inference.**

To calculate the sample standard deviation, we first calculate the sample mean and then the deviation of each observation from that mean.

When we use the sample mean to calculate deviations, we burn one degree of freedom in the data. As a consequence, if we divide the sum of the squared deviations (SS) by $n$, we underestimate the population variance on average.

Why?

### Sampling error

Our sample mean is an estimate of the population mean. In any given sample, it may be too high or too low. We call the difference between the sample mean and the population mean the sampling error.

Suppose the population mean is {{populationMean}}. We’ve chosen five samples of five observations each. The spread is the same in all five samples.

The table below shows why we systematically underestimate the population variance when we use the sample mean as a stand-in for the population mean and divide the sum of squares by $n$.

{{samplingErrorTable}}

{{errorComparison}}

For any given sample, we get the smallest sum of squared deviations when we measure from its own mean. Whenever there’s sampling error, that sum is smaller than the one we’d get using the population mean. As a consequence, dividing by $n$ gives us an estimate of the population variance that’s too low on average.

In fact, we’ll underestimate the population variance by $1/n$ on average. With a sample of five, that’s 20%. With a sample of ten, it’s 10%.

### Showing variance bias with simulation

We can prove mathematically that the downward bias is $1/n$ of the population variance, but first let’s use simulated data to show the bias in action.

In the simulation below, we draw independent observations from a uniform distribution.

Each dot represents one estimate of the variance. Use the buttons below to add samples to the simulation and observe what happens to the observed miss from the true variance. Change sample sizes and repeat.

{{playHint}}

Try increasing the sample size. Drawing more samples makes the bias easier to see. Increasing the number of observations in each sample makes the bias smaller.

{{varianceSimulation}}

With {{sampleSize}} observations per sample, dividing by {{divisor}} gives us {{expectedEstimate}} over repeated samples. That’s {{expectedMiss}} the population variance.

### Correcting the bias

Estimating the population mean from each sample uses up one degree of freedom. We can correct the bias in the sample variance by dividing the sum of squared deviations by the number of degrees of freedom left, $n - 1$.

The simulation below uses the same samples as the one above. The only difference is that we divide by $n - 1$ instead of $n$ to estimate the variance.

{{correctedSimulation}}

Even with small samples, dividing by the degrees of freedom gives us the population variance of 3 on average. As we draw more samples, the observed miss tends toward zero.

{{estimatesTable}}

### Why exactly does dividing by the degrees of freedom remove the bias?

When we measure deviations from the population mean, the average contribution of one observation to the sum of squares is the population variance.

Below we’ll show that using the sample mean reduces the sum of squares by **exactly that amount on average**. With $n$ independent observations, we therefore expect the sum to be $n - 1$ times the population variance. That’s why we divide by $n - 1$.

Let’s go back to the first table. To see how sampling error affects the total sum of squares, we keep the spread of the five observations constant across samples. Below, we show Samples 2 and 5 again. The population mean is {{exampleMean}}.

{{twoSamplesTable}}

For Sample 2, we get {{populationSS}} when we calculate SS around the population mean of {{referenceMean}} and {{sampleSS}} when we use the sample mean of {{sampleMean}}. The difference between these two numbers is {{difference}}:

{{differenceInSS}}

In any sample, the decrease equals the sample size $n$ times the squared difference between the sample mean $\bar{x}$ and the population mean $\mu$.

{{decreaseInSS}}

#### Sample 2

{{sample2Calculation}}

#### Sample 5

{{sample5Calculation}}

#### The deviation and the sampling error

Let’s explore where this logic of this formula. First, we take the first observation in Sample 5, {{firstObservation}}."##,
                " \n",
                r##"
1. We subtract the sample mean from the observation get its deviation from the sample mean, {{residual}}.

2. Then we add the sampling error, which is the difference between the sample mean and the population mean, {{error}}.

{{sample5Deviation}}

We can do the same thing for any observation $x_i$: subtract the sample mean, then add it right back.  This leaves the difference unchanged.

{{deviationIdentity}}

For brevity, we can abbreviate the deviation from the sample mean $(x_i - \bar{x})$ as $d_i$. Likewise, we'll use $e$ for the sampling error, $(\bar{x} - \mu)$.

{{residualAndError}}

#### Squaring both sides

We then multiply each side by itself. On the right, we multiply each term in the first pair of parentheses by each term in the second.

{{squareBothSides}}

#### Adding up the squared deviations

We then add up all $n$ observation, adding all three terms separately.

{{sumTerms}}

**First term.** Squaring and adding the deviations gives us the sum of squares.

{{firstTerm}}

**Second term.** We then multiply every deviation by $2e$. The easiest way to do this is to add the deviations together and then multiply the result by $2e$.

{{secondTerm}}

The deviations sum to zero. In Sample 5, we get

{{sumOfResiduals}}

**Third term.** Each observation contributes the same squared sampling error, so we can just add the value $n$ times.

{{thirdTerm}}

Now we can recombine the three terms and subtract the sum of squared deviations from both sides.

{{combineTerms}}

The sampling error $e$ tells us how far the sample mean lies above or below the population mean. Errors of the same size in either direction reduce SS by the same amount because we square tehm.

#### The reason for $n-1$

We lose one degree of freedom because the deviations have to sum to zero. The zero is fixed, so to speak.

What about the sum of squares? When we calculate deviations from the population mean, each observation contributes an average of $\sigma^2$ to the sum of squares. We have $n$ observations, so the sum of squares is just $n\sigma^2$.

In fact, using the sample mean to estimate the standard deviation causes us to lose exactly one observation’s variance. This is because on average te sum of squares contains **one population variance for each remaining degree of freedom**.

#### Average decrease across samples

We have so far calculated how much the sum of squares decreases in **a single sample**. We can also caclulate how much the SS decreases **on average**, across many samples."##,
                " \n",
                r##"
To do this, we take repeated random samples of $n$ independent observations from the population. Here, we will use capital letters $X_i$ and $\bar X$ to denote the observations and the mean that vary from sample to sample.

The average of the sample means is, on average, equal to the population mean across all samples. Their average squared deviation from the population mean $\mu$ is the variance of the {{samplingDistribution}}, or the average of $e^2$.

{{meanSquaredError}}

We then draw each observation $X_i$ from the same population, so each $X_i$ equals the population variance, $\sigma^2$. Because of independence, the variance of their sum equals the sum of their variances.

{{varianceOfSum}}

What happens to the variance when we divide the sum by $n$, not $n-1$, when calculating the sample mean?

Suppose we draw samples of five from a population with a mean of {{mean}}. The five observations will on average add up to {{expectedSum}}. In one sample, they add up to {{observedSum}}, which is 10 more than we expected.

Our sample mean is {{observedMean}}. The sum is 10 above its expected value and the sample mean is 2 above the population mean.

We have square those differences to calculate the variance. The sum is $10^2 = 100$. The mean is $2^2 = 4$. Dividing the difference by the sample size 5 is equivalent to dividing the squared difference by $5^2 = 25$.

As a rule, if the sum differs from its expected value by $d$, the sample mean differs from the population mean by $d/n$. Thus, squaring the difference gives us:

{{squaredDifference}}

So variance is the average of those squared distances. We then divide the variance of the sum by $n^2$.

{{varianceOfMean}}

The decrease in the sum of squares for a single sample is therefore $n e^2$. The sample size is a constant, so we can average the squared errors first and then multiply by $n$.

{{averageDecrease}}

This shows why using the sample mean in place of the population mean results in us on average underestimating the sum of squares by exactly one population variance.

We can now subtract that loss from the population mean's average sum of squares.

{{averageSS}}

Dividing by $n$ disperses that loss over all $n$ observations. Thus, our estimate falls short by $1/n$ of the population variance on average. Diviiing by the reamining $n-1$ degrees of freedom makes our estimates equal to the average population variance, $\sigma^2$.

{{unbiasedVariance}}"##,
            ),
        ),
        (
            "normal-curve",
            "formula",
            "step-3",
            "1936e21d84380ea5e3174f27346d91cf",
            "Deviation from the mean",
            "The deviation of x from the mean",
            r##"Here is the whole normal equation again.

$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

This part of the exponent should look familiar.

$$(x-\mu)^2$$

This resembles how we calculate deviations in service of calculating a standard deviation, where we subtract the mean $\mu$ from each value $x$ and square the result.

You may also notice that in the normal function we divide by $2\sigma^2$. This resembles how we calculate a z-score. We take $x-\mu$ and divide it by the standard deviation $\sigma$.

$$z=\frac{x-\mu}{\sigma}$$

In the normal equation, however, we square $\sigma$ and then multiply by 2. We’ll explain why on the next page.

:::details A refresher on z-scores

A z-score tells us how many standard deviations above or below the mean $x$ is.

Suppose $x$ is 2 above the mean. When $\sigma=1$, we are two standard deviations above the mean. If $\sigma=2$, we would be only one standard deviation above it.

{{distance}}

:::"##,
        ),
        (
            "normal-curve",
            "formula",
            "step-4",
            "da02be9ddbc4e4a378054ca0028710fa",
            "Making it bell shaped",
            "Where does the bell shape come from?",
            r##"On the last page, we made the connection between the z-score and the formula for the normal curve. A z-score, $z$, tells us how many standard deviations above or below the mean $x$ is.

$$z=\frac{x-\mu}{\sigma}$$

If we square the z-score, we square both the numerator and the denominator.

$$z^2=\left(\frac{x-\mu}{\sigma}\right)^2=\frac{(x-\mu)^2}{\sigma^2}$$

Look back at the exponent in the normal equation. We have the squared z-score, divided by 2, with a minus sign in front.

$$-\frac{(x-\mu)^2}{2\sigma^2}=-\frac{z^2}{2}$$

Look what happens when we plot $-z^2/2$.

{{shape}}

It almost looks like the normal curve, but it's not quite there.

### Exponentiating $-\frac{z^2}{2}$

Raising $e$ to a negative power results in a number between 0 and 1, up to $e^0=1$. If we exponentiate $-\frac{z^2}{2}$, we get:

$$e^{-\frac{z^2}{2}}$$

If we substitute in the full definition of $z$, $(x-\mu)/\sigma$, we get the right-half of the normal formula.

$$e^{-z^2/2}=e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

See what happens below when we plug every value of $z$ from $-4$ to $4$ in increments of $0.1$ into the above equation and plot it.

{{bellHeights}}

This shape now *almost* perfectly resembles the normal curve.

### What’s the area under this curve?

Earlier, we showed that integrating the standard normal curve from $-2$ to $2$ gives us a familiar probability, about 0.95. What if we integrate the curve above from $-2$ to $2$?

$$\int_{-2}^{2}e^{-z^2/2}\,dz\approx 2.393$$

The result is greater than 1 because we have not yet scaled the function so that the total area under the curve is 1. Doing so is a requirement for a probability density function, where the area under the curve must sum to 1. We’ll demonstrate how to do this on the next page."##,
        ),
        (
            "normal-curve",
            "formula",
            "step-5",
            "10b8b3e64d60c89e7cc4227f7c584d97",
            "To a probability distribution",
            "Why do we divide by σ√(2π) to scale to a probability distribution?",
            concat!(
                r##"At the end of the last section, we integrated $e^{-z^2/2}$ from $-2$ to $2$ and found that the area was about $2.393$. We expected about $0.95$ for the same interval under the standard normal curve."##,
                " \n",
                r##"
They differ because we used only the exponential part of the formula. If we integrate that part of the equation over the *entire* curve, we get:

$$\int_{-\infty}^{\infty} e^{-z^2/2}\,dz = \sqrt{2\pi} \approx 2.51$$

Look what happens when we divide the area from $-2$ to $2$ by $2.51$.

$$\frac{\displaystyle\int_{-2}^{2} e^{-z^2/2}\,dz}{\sqrt{2\pi}} \approx \frac{2.393}{2.51} \approx 0.95$$

That gives us the expected 95%. When we divide every height by $\sqrt{2\pi}$, we also divide every area by $\sqrt{2\pi}$. This scales the total area to 1.

### Why do we also divide by $\sigma$?

So far, we have worked only with $z$-scores, where the standard deviation is 1. If we double the standard deviation, the curve doubles in width, also doubling the area. We have to keep the area equal to. To do, we divide by 2:

{{area}}

For any standard deviation $\sigma$, the area under the exponential part of the normal distribution formula is $\sigma\sqrt{2\pi}$. $\sigma\sqrt{2\pi}$ is just a scaling factor. We divide every height by it so the total area under the curve is 1. That’s it!"##,
            ),
        ),
        (
            "normal-curve",
            "formula",
            "step-6",
            "d0db0b2b36610c4d8f5f10e28f331e4b",
            "The complete formula",
            "How do the pieces fit together?",
            r##"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

The mean of the normal cruve is its center. The standard deviation controls the width. The exponential part of the formula provides the bell shape. The scaling factor forces the total area equal to 1.

Below, you can see how various parts of the formula work by allowing you to set a standard deviation and leave out one part of the formula at a time. You can then see how the center, width, and area of the curve change.

{{pieces}}"##,
        ),
        (
            "normal-curve",
            "formula",
            "step-7",
            "46ca3c0c8142b90f0cc3954356c81ee5",
            "Likelihood connection",
            "How do we use the height to estimate a mean?",
            r##"$$f(x)=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

When we know the mean and standard deviation, we can calculate the height (density) of the normal curve for any value of $x$.

What if we have observed some value $x$, but the mean is unknown?

We can use the likelihood to estimate it. For a single observation, the **likelihood** is the height of the density curve at $x$.

We can see this by holding the specific observation $x$ and the standard deviation constant. We can then try different means and see what happens to the heights of the resulting curves at $x$.

{{one}}

The mean that results in the greatest height at $x$ is the **maximum likelihood estimate**. With a single observation, the greatest height occurs at $x$.

If you have ever seen the phrase “maximum likelihood estimation,” this is the most basic example of it. In general, we look for the parameter values that maximize the likelihood of the observed data.

### Maximum likelihood example

Above, we used only a single observation. Let’s expand this to $n=3$ with three independent observations, 0, 1, and 2, from the same normal distribution. We know the standard deviation is 1.

For each candidate mean, to get the likelihood we calculate three heights and multiply them together.

{{many}}

The resulting mean with the largest product is the **maximum likelihood estimate**. In this case it’s 1, the sample mean. Moving the mean toward either end increases the height at that specific point, but the overall product gets smaller.

### Log likelihood

If you’ve done any modeling, you may have seen the phrase **log likelihood**. When working with small densities, multiplying them together can quickly make the product very, very small. Computers have trouble with very small numbers and can eventually round the product to zero. This is called *underflow*.

Adding the logs of a set of positive values and exponentiating the result is the same as multiplying those values.

Here we’ll use the natural log. Let’s take the log of each of the three heights above and add them. (We round only for display.)

{{logSum}}

If we exponentiate the sum, we get the same likelihood we got above by multiplying the three heights.

{{exponentiate}}

This is why we use logarithms for maximum likelihood estimation. Adding log likelihoods, instead of multiplying them in their base unit, allows us to avoid underflow. Because the logarithm always increases, maximizing the log likelihood is equivalent to maximizing the (non-log) likelihood."##,
        ),
        (
            "normal-distributions-in-nature",
            "diffusion",
            "step-8",
            "bcfb1bd8ffe7d1d0b6f66fbb034b3ca9",
            "Brownian motion",
            "Einstein and Perrin linked Brownian motion to water molecules",
            r##"In 1827 the botanist Robert Brown put water under a microscope and observed it. He saw tiny particles from pollen grains jiggle in the water. He noticed that nothing seemed to push them and the motion never stopped [@brown1828].

In 1905, about a century later, Albert Einstein proposed an explanation. He suggested that the jiggling was the result of countless collisions with water molecules. He predicted that the spread of molecules in water the would expand with the square root of time [@einstein1905]. Several years later, in 1908, Jean Perrin experimentally confirmed Einstein's  [@perrinNobel]"##,
        ),
        (
            "normal-distributions-in-nature",
            "genetics",
            "step-7",
            "e446fae416b9745a65c02b7f5c20f3a5",
            "Genes in the real world",
            "How well does our simulation reflect human genetics?",
            concat!(
                r##"The 12,111 variants found in the 2022 study account for about 40% of the variation in height among people of European ancestry [@yengo2022]. Another twin study of women across eight countries estimated that between 68% and 84% of variation in height is genetic [@silventoinen2003]."##,
                " \n",
                r##"
Our simulation assumes an 80% genetic share spread evenly across its variants. It gives every variant the same effect on height. Within each variant, each copy has the same 50% chance of being the tall-linked or short-linked allele. Real variants differ in both effect size and how common the tall-linked allele is.

Living conditions also affect the average population height. For example, women in South Korea became on average about 20.2 cm taller over a century's time. Height changed little in some other countries [@ncdrisc2016].

This model covers one sex. In the above twin study, women averaged 163 cm in Italy and 171 cm in the Netherlands. Men averaged 177 cm and 184 cm [@silventoinen2003]. A population of men and women together is in fact a blend of two overlapping normal curves. Here the mean is {{meanHeight}} cm, as for women in Italy. The standard deviation of {{sdHeight}} cm comes from a study of twin cohorts [@jelenkovic2016]. It differs by population.

{{heightByRegion}}"##,
            ),
        ),
        (
            "p-values",
            "null-hypothesis",
            "step-2",
            "cf2b2d6a508721949a7ee9e8e2d0e38c",
            "Sampling distribution",
            "The sampling distribution under the null hypothesis",
            r##"The **sampling distribution of the mean** tells us how the means of all possible samples of the same size are distributed.

{{sample}}

Our sample of {{sampleSize}} cats had a mean of **{{sampleMean}}**.

Let’s use simulation to force the null hypothesis to be true by setting the population mean to {{populationMean}}.  We’ll draw 10,000 samples of size {{sampleSize}} from this population and calculate the mean for each sample.

How many of those sample means will be {{criterion}}?

{{distribution}}

Of our 10,000 simulated samples, **{{extremeCount}}** had a mean {{comparison}}. We’ve marked those sample means in red.

Our estimate of the **{{sided}} p-value** is thus **{{percentage}}**.

{{count}}

If the true population mean were {{populationMean}}, we would expect a sample mean {{extreme}} {{sampleMean}} around **{{percentage}}** of the time.

To better understand the logic of how the above histogram was created, explore the [sampling distribution](/concepts/sampling-distribution/sample-means#many-samples).

### One-sided vs. two-sided hypothesis tests

In a two-sided test, we count both tails because we ask whether the average distance **differs from** {{populationMean}}. We do not pre-specify in which direction.

If we have good reason to expect a change to go only in a single direction, we can use a one-sided test. For example, if we asked whether the average distance is **greater than** {{populationMean}}, we would then count only sample means of {{sampleMean}} or more. This is a **one-sided test**.

On the next page, we will use the same sample to calculate and interpret a p-value when we don’t know the population distribution."##,
        ),
        (
            "p-values",
            "null-hypothesis",
            "step-3",
            "f1d6d31089c963ed97a76b856bb4e14f",
            "Calculating p-values",
            "Calculating and interpreting a p-value",
            r##"On the last page, we could draw as many samples as we wanted from our population of cats. In practice, we will have just one sample to work with. We will need to use the properties of known probability distributions, like the normal distribution or Student's $t$-distribution, to make inferences about the population from the sample.

Our sample is depicted below.

{{sample}}

Let's now walk through the steps for calculating p-values.

### State the null hypothesis

We want to test whether we can reject the hypothesis that our village cats travel an average of {{nullMean}} per day.

{{hypothesis}}

### Decide on $\alpha$

Before we collect our sample, we decide how small the p-value needs to be for us to reject the null hypothesis. We call this threshold the **significance level**, $\alpha$. We reject the null hypothesis if $p \leq \alpha$.

A common choice is $\alpha = 0.05$, but some studies use a smaller threshold, like $\alpha = 0.01$. Some studies in genetics and genomics use even smaller thresholds, such as $5 \times 10^{-8}$ [@yengo2022].

{{alpha}}

### Calculate the test statistic

We then need to calculate how many estimated standard errors our sample mean of {{sampleMean}} is from {{nullMean}}.

To do this, we first calculate our [standard error estimate](/concepts/sampling-distribution/sample-means#standard-error) by dividing the sample standard deviation by the square root of the sample size.

{{standardError}}

We subtract the hypothesized mean from our sample mean and divide by the estimated standard error. We call the result the **t-statistic**.

{{calculation}}

### Calculate and interpret the p-value

In many common statistical tests, like testing a sample mean or a coefficient in a linear regression, we use the $t$-distribution. Other tests, like those commonly used in logistic regression, rely on the standard normal distribution.

The $t$-distribution approaches the standard normal distribution as sample size increases. In larger samples, there is effectively no difference between the normal and $t$ distributions.

Here, we use the $t$-distribution with {{df}} degrees of freedom. Because this is a  two-sided test we sum up the area in both tails.

{{tails}}

{{interpretation}}

The p-value tells us **how unusual our observed t-statistic would be** if the null hypothesis were true. It **does not** tell us the probability that the null hypothesis is true.

{{decision}}"##,
        ),
        (
            "student-t",
            "overview",
            "step-1",
            "e8fe4d3db4c5285b70edca4483aa0dc4",
            "Heavier tails",
            "How does the t-distribution differ from the normal distribution?",
            r##"Student’s **t-distribution** is a symmetric, bell-shaped probability distribution centered at zero. The distrubtion has heavier tails than the [normal distribution](/concepts/normal-distribution). Consequently, values farther from zero are more likely in the t-distribution than the normal distribution.

We use the t-distribution to calculate [confidence intervals](/concepts/confidence-intervals) and [p-values](/concepts/p-values) from samples, such as when we test whether a population mean differs from a particular value or whether a coefficient in a linear regression differs from zero.

{{comparison}}

The normal distribution has two parameters, the mean $\mu$ and standard deviation $\sigma$. The standard t-distribution shown above has one parameter, the degrees of freedom.

### Degrees of freedom

The shape of the t-distribution depends on its degrees of freedom. For a single sample mean, we have $n-1$ degrees of freedom. For example, a sample of 5 observations gives 4 degrees of freedom. [Learn more about degrees of freedom here.](/concepts/degrees-of-freedom/free-values)

As the degrees of freedom increase, the t-distribution approaches the standard normal distribution. Click “Play” below to watch the t-distribution converge to the normal distribution, starting at 1 degree of freedom.

{{convergence}}

[Why do we use the t-distribution instead of the normal distribution?](/concepts/why-t)"##,
        ),
        (
            "why-t-draft",
            "sampling-error",
            "step-2",
            "cb29fd0607b6757787c8cd3ebb526606",
            "Quantifying the problem",
            "Quantifying the uncertainty caused by estimating the standard deviation with a sample",
            concat!(
                r##"On the last page, we used simulation to show that relying on the normal distribution to calculate p-values caused us to reject the null hypothesis too frequently, especially when sample sizes were smaller. Using the t-distribution to calculate p-values did not cause this problem.

In our example, **calculating a p-value requires estimating the standard error.** We do not actually know the population standard deviation, so we estimate it using the standard deviation from the sample. When calculating the sample variance, we divide the sum of squared deviations from the sample mean by $n-1$ to avoid underestimating the population variance on average. This is a **bias correction**. [See our explainer on degrees of freedom to understand why.](/concepts/degrees-of-freedom/free-values)

Using $n-1$ in the denominator makes $s^2$ an unbiased estimate of $\sigma^2$, but we will still systematically underestimate $s$. This is because our estimate of the standard error is subject to **sampling error**. Sometimes we overestimate the standard error and sometimes we underestimate it due to the vagaries of sampling. You might intuitively expect these errors to cancel each other out, but they do not.

Recall that we divide the difference between the sample mean and the hypothesized mean by the estimated standard error to calculate our test statistic.

$$t=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}$$

Suppose we underestimate the standard error by 50%. We would then divide by $0.5$ times the true standard error, which would result in our test statistic doubling. On the other hand, if we overestimated the standard error by 50%, we would divide by $1.5$ times the true standard error. In this case, our test statistic decreases by only a third."##,
                " \n",
                r##"
Below, you can move the standard error up and down to see how much the test statistic shrinks or grows.

{{seEstimate}}

The key thing to understand is that **underestimating the standard error has a *larger* effect on the magnitude of our test statistic than overestimating it by the same percentage.**

In the figure, the sample mean is held constant. However, across repeated samples, both the sample mean and the estimated standard error will vary. When sample sizes are smaller, the denominator is smaller. Small denominaotors can result in comparatively large test statistic, even when the difference between the sample mean and the hypothesized mean is not all that large.

Across all possible standard errors that would result from repeated sampling, we get more **extreme test statistics** than the standard normal distribution predicts.

The practical consequence is that if we use the normal distribution to determine the cutoffs for rejecting the null hypothesis, we will reject a true null hypothesis too often.

### Quantifying the impact of sampling uncertainty

The above problem is more pronounced with smaller samples because our estimate of the population standard deviation varies more from sample to sample when sample sizes are lower."##,
                " \n",
                r##"
The below table shows the **expected rejection rates** for the two sets of cutoffs. The last column shows how much the rejection rate exceeds our 5% target in percentage points (pp).

{{rates}}

### The test statistic has its own sampling distribution.

To calculate a test statistic, e subtract the mean specified in the null hypothesis from the sample mean: $\bar{x} - \mu$. We then divide by the estimated standard error:

$$t = \frac{\bar{x} - \mu}{\widehat{\mathrm{SE}}}$$

When we divide by the estimated standard error, we are *standardizing* the difference between the sample mean and the hypothesized mean $\mu_0$. The resulting **test statistic** quantifies how far away our sample mean is from the hypothesized mean in estimated standard error units.

Just as we can draw thousands of samples and calculate a sample mean for each, we can do the same with teset statistics. Thus, **the test statistic has a sampling distribution of its own.**

When the null hypothesis is true and we estimate the standard error using a random sample of size $n$ from a normal population, the sampling distribution of this test statistic is the **t-distribution with $n-1$ degrees of freedom**.

On the next page, we explain *how* the t-distribution is derived."##,
            ),
        ),
        (
            "why-t-draft",
            "sampling-error",
            "step-3",
            "a497d876d2df7f04955e4ca3b4bbb85c",
            "What the t-distribution does",
            "How the t-distribution accounts for uncertainty in the estimated standard error",
            concat!(
                r##"On the last page, we demonstrated that, in the context of null hypothesis significance testing, using the normal distribution instead of the t-distribution to calculate p-values from our test statistics caused us to reject a true null hypothesis too frequently. This error arose because we treated the sampling distribution of our *test statistics* as normal when, in fact, it followed a t-distribution.

Let us now explain *how* the t-distribution fixes this problem.

### Restating the problem

Suppose we have this null hypothesis:

$$H_0: \mu = 2 $$

Suppose we somehow know the true standard error:

$$\mathrm{SE} = 0.2 $$

Then suppose we draw a sample mean of 2.3. Our test statistic, which we call $z$ because it is based upon a population standard deviation, is:

$$z = \frac{2.3 - 2}{0.2} = \frac{0.3}{0.2} = 1.5$$

If we instead *estimated* the standard error to be $0.1$, the test statistic, which we call $t$ because it's based upon a sample standard deviation, would be:

$$t = \frac{2.3 - 2}{0.1} = \frac{0.3}{0.1} = 3$$

Our sample mean is $0.3$ above the hypothesized mean. That difference amounts to $1.5$ true standard errors, but $3$ estimated standard errors--twice as many. If we used the standard normal curve for both, we’d reject the null hypothesis at the 5% level for $t = 3$ but not for $z = 1.5$.

**By what factor did underestimating the standard error increase our test statistic?** We divide $t$ by $z$. To divide by a fraction, we flip it and multiply.

$$\begin{aligned}
\frac{t}{z}&=\frac{3}{1.5}\\[8pt]
&=\frac{0.3}{0.1}\div\frac{0.3}{0.2}\\[8pt]
&=\frac{\cancel{0.3}}{0.1}\times\frac{0.2}{\cancel{0.3}}\\[8pt]
&=\frac{0.2}{0.1}=2
\end{aligned}$$

That $2$ is the multiplier. **Cutting the standard error in half results in a test statistic of *3*, twice the true value 1.5.**

The $0.3$ cancels out because we use the same sample both times. The same thing happens for any nonzero difference in $\bar{x}-\mu_0$."##,
                " \n",
                r##"
Below we rewrite this calculatin using $\mathrm{SE}$ for $0.2$ and $\widehat{\mathrm{SE}}$ for $0.1$.

$$\begin{aligned}
\frac{t}{z}&=\frac{\bar{x}-\mu_0}{\widehat{\mathrm{SE}}}\div\frac{\bar{x}-\mu_0}{\mathrm{SE}}\\[6pt]
&=\frac{\cancel{\bar{x}-\mu_0}}{\widehat{\mathrm{SE}}}\times\frac{\mathrm{SE}}{\cancel{\bar{x}-\mu_0}}\\[6pt]
&=\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}
\end{aligned}$$

We are left with the true standard error divided by our estimate.

If we substitute the formulas for both standard errors, the $\sqrt{n}$ terms cancel.

$$\frac{\mathrm{SE}}{\widehat{\mathrm{SE}}}=\frac{\sigma/\sqrt{n}}{s/\sqrt{n}}=\frac{\sigma}{s}$$

We have thus formalized a way to quantify how much sampling error affects the test statistic:

$$ t = z \times \frac{\sigma}{s}$$

If we underestimate the population variance, $s$ is smaller than $\sigma$, so $\sigma/s$ is greater than 1. For example, if $s$ is half of $\sigma$, our test statistic doubles in magnitude.

For any given cutoff, how often we reject a true null hypothesis depends on how frequently we underestimate or overestimate the standard error and by how much.

### Simulating the t-distribution

We can simulate the t-distribution without knowing anything about the exact formula for the t-distribution. This will demonstrate that the t-distribution arises from multiplying each z-score by its corresponding $\sigma/s$.

To do this, all we need to do is draw samples from a normal population with a known mean and standard deviation. Our null hypothesis states $\mu = 2$. As in the example above, we set the true standard error to $0.2$ miles. Since $\mathrm{SE} = \sigma/\sqrt{n}$, we adjust the population standard deviation to keep the true standard error the same at each sample size.

$$\sigma = 0.2\sqrt{n}$$

This allows us to calculate:

$$t = z \times \frac{0.2}{\widehat{\mathrm{SE}}}$$

For each draw, we calculate the z-score as:

$$z = \frac{\bar{x} - 2}{0.2}$$

And then multiply it by:

$$\frac{0.2}{s/\sqrt{n}} = \frac{0.2\sqrt{n}}{s} = \frac{\sigma}{s}$$

Below, we simulate one million samples from a normal population and perform the above calculation for each sample.

{{products}}

The first histogram shows the values of $\sigma/s$. Notice how it's skewed to the right. This reflects the asymmetry we described earlier. When we *underestimate* our standard error, it has a larger effect on the magnitude of our test statistic than if we overestimate it by the same percentage.

The second histogram shows what happens when we multiply each $z$ by its corresponding $\sigma/s$. **The products follow a t-distribution.** We generated the histogram without using the formula for the t-distribution. Notice how closely the theoretical t-distribution, drawn in black, follows the bars.

### Comparing simulated and exact t critical values

For a two-sided test, we care about how far $t$ is from zero in either direction. Using our simulated data, we can therefore take the absolute value of each product.

$$|t|=\left|z\times\frac{\sigma}{s}\right|$$

And then plot all of them:

{{cutoffs}}

The default settings use a two-sided test at the 5% level. We mark  the **95th percentile** of $|t|$. The 5% of samples beyond that line include both large negative and large positive values of $t$. Notice how the simulated cutoff closely matches the critical value from the t-distribution.

With larger samples, the sampling error in $s$ will be smaller, abd si $\sigma/s$ is typically closer to 1. For this reason, critical values from the t-distribution converge to those from the normal distribution over large samples.

:::details Calculating the critical values without simulation

For each sample, we calculate

$$t=\frac{\bar{x}-\mu_0}{s/\sqrt{n}}.$$

We don’t know how much error there is in $s$ because we do not know $\sigma$. We do know however how $s^2$ varies when drawing independent observations from a normal population,. With $\nu=n-1$ degrees of freedom, the below value has has a chi-square distribution.

$$Q=\nu\frac{s^2}{\sigma^2}\sim\chi^2_\nu$$

If we divide by $\nu$, take the square root, and then invert the ratio, we get:

$$\frac{\sigma}{s}=\sqrt{\frac{\nu}{Q}}.$$

The sample mean and variance are independent under the null hypothesis. Therefore, we can calculate the probability of exceeding any cutoff for each possible value of $\sigma/s$.

We can then choose the cutoffs that give us the desired tail percentage after averaging those probabilities.

:::"##,
            ),
        ),
    ] {
        let slots = Json(crate::cms::extract_slots(body));
        db::query!(
            "UPDATE content_blocks b SET label = {label}, title = {title}, body = {body}, slots = {slots}, updated_at = {now}
             FROM concept_pages p JOIN concepts c ON p.concept_id = c.id
             WHERE b.concept_page_id = p.id AND c.slug = {concept} AND p.slug = {page}
               AND b.block_key = {key} AND NOT b.has_draft AND NOT p.has_draft
               AND md5(jsonb_build_array(b.label, b.title, b.body)::text) = {previous}"
        )
        .update()
        .await?;
    }

    // The CMS stores inline paragraphs only when the author overrides the default.
    for (concept, page, key, position, body) in [
        (
            "normal-distributions-in-nature",
            "genetics",
            "inline-genetics-copy-effect",
            7,
            "Each copy of a variant adds or subtracts {{value1}} with equal chance.",
        ),
        (
            "normal-distributions-in-nature",
            "genetics",
            "inline-genetics-environment-effect",
            8,
            "Environment adds normal variation with a standard deviation of {{value1}}.",
        ),
        (
            "normal-distributions-in-nature",
            "measurement",
            "inline-measurement-source-error",
            7,
            "Each source is off by any amount between −0.5″ and +0.5″. Every amount is equally likely.",
        ),
        (
            "sampling-distribution",
            "sample-means",
            "inline-cat-zero-spread",
            11,
            r##"The sampled distances are all equa and the estimated SE is zero. A normal curve cannot be drawn when the SE is zero."##,
        ),
        (
            "sampling-distribution",
            "sample-means",
            "inline-cat-estimated-proportions",
            12,
            r##"The above percentages correspond to the normal curve. Even if we knew the exact standard error, sampling error would almost always make our sample mean differ from the population mean. That would move all intervals away from the center of the sampling distribution."##,
        ),
        (
            "student-t",
            "overview",
            "inline-critical-values",
            3,
            r##"The **critical values** for a two-sided {{value2}} confidence interval are {{value1}}. With {{value3}} {{value4}} of freedom, these values are approximately ±{{value5}} for t and ±{{value6}} for the standard normal distribution."##,
        ),
        (
            "student-t",
            "overview",
            "inline-student-cdf",
            5,
            r##"The cumulative distribution function (CDF) gives the probability of a t-score at or below a cutoff. The height of the CDF equals the area under the t-distribution to the left of the above cutoff. This includes any part of the tail not visible beyond the left edge of the graph."##,
        ),

    ] {
        let mut names = crate::cms::extract_slots(body);
        names.sort();
        let slots = Json(names);
        db::query!(
            "INSERT INTO content_blocks (concept_page_id, block_key, position, label, title, body, slots, has_draft, created_at, updated_at)
             SELECT p.id, {key}, {position}, 'Text', 'Text', {body}, {slots}, false, {now}, {now}
             FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
             WHERE c.slug = {concept} AND p.slug = {page} AND NOT p.has_draft
             ON CONFLICT (concept_page_id, block_key) DO NOTHING"
        )
        .update()
        .await?;
    }
    Ok(())
}
