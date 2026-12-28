use laravel::db::{self, Transaction};

const BODY: &str = concat!(
    r##"The **law of large numbers** states that if we make independent and identically distributed (i.i.d.) draws from a population with a finite mean (i.e., there is in fact a "true" mean), the average of those values will converge to the population mean as the number of draws increases.

### Independence

Independence means that the probability of drawing a value in any given range does not depend on the values of the other draws.

For example, when flipping a fair coin, the outcome of any toss does not affect future tosses.

In the context of sampling, knowing the values of past draws tells us nothing about the value of the next draw.

A common misunderstanding of independence is the "gambler's fallacy," where a gambler playing roulette thinks, for example, that if the ball has not fallen on red for a while, it is thus more likely to be red on the next spin. Conversely, gamblers will sometimes think a number or color is "hot." In both cases, people incorrectly assume future draws' values depend on prior ones."##,
    " \n",
    r##"
Often the gambler's fallacy derives from a knowledge that over time, for example, red and black should occur in equal proportion. However, people mistakenly think that the probability of events must change to restore balance. Instead, as the number of spins increases, any particular run accounts for a smaller and smaller proportion of the total.

### Identically distributed

Identically distributed means that all draws come from the same probability distribution.

For example, if we flip the same fair coin each time, the probability of heads is 50% on every toss.

### Illustration

Choose a scenario and click **Play** below to simulate the law of large numbers. We expect to see the sample averages converge to the population mean.

{{illustration}}

### Handling violations of i.i.d. in practice

If we sample several people from the same household and their responses are correlated, this violates independence.

We can also make i.i.d. draws and still get the wrong answer. For example, suppose we conduct a survey by random digit dialing. Some people don’t have a phone. Others refuse to pick up when they don’t recognize the number.

Calling more people does not fix nonresponse. Our sample average will converge to the mean among people who answer the phone only.

Sometimes certain segments of the population are purposely oversampled to ensure we have enough observations from a subgroup of theoretical interest. If we know each subject's probability of being selected, we can weight the results to "fix" the imbalance. This is done by taking the inverse of the subject's probability of selection."##,
    " \n",
    r##"
For example, if one person has a probability of selection of $\frac{1}{2}$, their weight is $\frac{2}{1} = 2$. If it is $\frac{1}{5}$, their weight is $\frac{5}{1} = 5$. To get the weighted estimate, we multiply each sample value by its weight, sum them all up, and devide by the total sum of the weights. The result is a a weighted estimate of the population mean. One can see from this example that less probable items count for more; this "makes up" for their lower probability of selection."##,
    " \n",
    r##"
Likewise, in surveys and polls, we can adjust the weights to account for differences in how likely people are to respond. Weighting can reduce bias in a population estimate, but it does not restore i.i.d. to the original sample draws."##,
);

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let now = laravel::now();
    let body = BODY;
    db::query!(
        "UPDATE content_blocks b SET body = {body}, updated_at = {now}
         FROM concept_pages p JOIN concepts c ON c.id = p.concept_id
         WHERE b.concept_page_id = p.id AND c.slug = 'law-of-large-numbers'
           AND p.slug = 'overview' AND b.block_key = 'step-1'
           AND NOT b.has_draft AND NOT p.has_draft AND md5(b.body) = '56ae9b6479892f30db542c95ef88e249'"
    )
    .update()
    .await?;

    db::query!(
        "UPDATE concepts SET position = CASE WHEN slug = 'degrees-of-freedom' THEN 9 ELSE position - 1 END
         WHERE position BETWEEN 3 AND 9"
    )
    .update()
    .await?;
    Ok(())
}
