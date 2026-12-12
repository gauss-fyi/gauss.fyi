use laravel::db::{self, Transaction, col, values};

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("concepts", |table| {
            table.string("level").default("Beginner");
        })
        .await?;

    for (slug, level) in [
        ("degrees-of-freedom", "Intermediate"),
        ("sampling-distributions", "Intermediate"),
        ("linear-regression", "Intermediate"),
        ("logit", "Intermediate"),
        ("interaction-effects", "Advanced"),
        ("odds-ratio-collapsibility", "Advanced"),
        ("marginalization", "Advanced"),
    ] {
        db::table("concepts")
            .filter(col("slug").eq(slug))
            .update(values! { level: level, updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
