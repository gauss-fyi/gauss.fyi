use laravel::db::{self, Json, Transaction, col, values};

struct Outline {
    slug: &'static str,
    page: &'static str,
    title: &'static str,
    tags: &'static [&'static str],
    steps: &'static [(&'static str, &'static str)],
}

const OUTLINES: &[Outline] = &[
    Outline {
        slug: "sampling-distribution",
        page: "sample-means",
        title: "What is a sampling distribution?",
        tags: &["sampling","distributions"],
        steps: &[
            ("One sample", "What is the mean whisker length in one sample?"),
            ("Repeated samples", "How does the mean vary from sample to sample?"),
            ("Sampling distribution", "What does each point in the sampling distribution represent?"),
        ],
    },
    Outline {
        slug: "standard-error",
        page: "mean",
        title: "What is a standard error?",
        tags: &["sampling","inference"],
        steps: &[
            ("SD and SE", "How do the standard deviation and the standard error differ?"),
            ("Sample size", "What happens to the standard error as the sample size increases?"),
            ("Estimating the SE", "How do we estimate the standard error from one sample?"),
        ],
    },
    Outline {
        slug: "central-limit-theorem",
        page: "sample-means",
        title: "What is the central limit theorem?",
        tags: &["sampling","distributions"],
        steps: &[
            ("Population shape", "What if the population is skewed?"),
            ("Sample size", "How does sample size affect the shape of the sampling distribution?"),
            ("The normal approximation", "When is a normal approximation useful?"),
        ],
    },
    Outline {
        slug: "confidence-intervals",
        page: "mean",
        title: "What is a confidence interval?",
        tags: &["inference"],
        steps: &[
            ("One interval", "How do we calculate a confidence interval for the mean?"),
            ("Repeated samples", "What does 95% confidence mean?"),
            ("Interval width", "What makes a confidence interval wider or narrower?"),
        ],
    },
    Outline {
        slug: "p-values",
        page: "null-hypothesis",
        title: "What is a p-value?",
        tags: &["inference"],
        steps: &[
            ("Null hypothesis", "What if the mean whisker length is still 7 cm?"),
            ("The tails", "Which results are at least as extreme as ours?"),
            ("Interpretation", "What does the p-value tell us?"),
        ],
    },
];

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let section_id: Option<i64> = db::table("sections")
        .filter(col("slug").eq("fundamentals"))
        .value("id")
        .await?;
    for (index, outline) in OUTLINES.iter().enumerate() {
        let concept_id: i64 = db::table("concepts")
            .insert_get_id(
                values! {
                    slug: outline.slug, title: outline.title, summary: "Draft outline", position: 90 + index as i32,
                    section_id: section_id, simulations: Json([outline.page]), component: "Concepts/Outline",
                    level: "Intermediate", tags: Json(outline.tags), created_at: laravel::now(), updated_at: laravel::now(),
                },
                "id",
            )
            .await?;
        let page_id: i64 = db::table("concept_pages")
            .insert_get_id(
                values! {
                    concept_id: concept_id, slug: outline.page, position: 0, label: "Outline", has_draft: false,
                    published_at: laravel::now(), created_at: laravel::now(), updated_at: laravel::now(),
                },
                "id",
            )
            .await?;
        for (position, &(label, title)) in outline.steps.iter().enumerate() {
            db::table("content_blocks")
                .insert(values! {
                    concept_page_id: page_id, block_key: format!("step-{}", position + 1), position: position as i32,
                    label: label, title: title, body: "", slots: Json(Vec::<String>::new()),
                    has_draft: false, created_at: laravel::now(), updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}
