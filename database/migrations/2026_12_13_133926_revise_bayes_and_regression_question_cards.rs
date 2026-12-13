use laravel::db::{self, Transaction, col, values};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    db::table("concepts")
        .filter(col("slug").eq("bayes-rule") & col("title").eq("How does Bayes' rule update a probability?"))
        .update(values! {
            title: "How does Bayes' rule work?",
            updated_at: laravel::now(),
        })
        .await?;

    for (slug, previous, summary) in [
        (
            "bayes-rule",
            "Bayes' rule combines a base rate with new evidence, shown with the librarian-or-farmer problem.",
            "See how we use Bayes’ rule to update a probability estimate in light of new information.",
        ),
        (
            "linear-regression",
            "A regression line traces conditional means, with a normal distribution at every point along it.",
            "Explore the mechanics of regression lines and why they tell us the conditional mean of an outcome for a set of independent variables.",
        ),
    ] {
        db::table("concepts")
            .filter(col("slug").eq(slug) & col("summary").eq(previous))
            .update(values! { summary: summary, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
