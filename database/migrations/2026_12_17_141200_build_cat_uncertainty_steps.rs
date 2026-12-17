use laravel::db::{self, Json, Transaction, col, values};

#[derive(db::FromRow)]
struct Step {
    id: i64,
    block_key: String,
    title: String,
    body: String,
    draft_title: Option<String>,
    draft_body: Option<String>,
}

const HEADING: &str = "### Relationship between sample size and standard error";
const FOURFOLD: &str = r"Each time we quadruple the number of cats in a sample, we cut the standard error of the mean in half.

{{fourfold}}

Why four times as many cats? We divide the population standard deviation by the square root of the sample size. Going from 25 to 100 to 400 cats doubles the divisor each time, from 5 to 10 to 20.

$$\mathrm{SE}(\bar x)=\frac{\sigma}{\sqrt{n}} \qquad \frac{\sigma}{\sqrt{4n}}=\frac{\sigma}{2\sqrt{n}}$$";

fn standard_error(body: &str) -> String {
    if body.contains("{{fourfold}}") {
        return body.to_owned();
    }
    let body = body.replace("### Relatioship between sample size and standard error", HEADING);
    let note = "-- show the 4x relation and explain it";
    if body.contains(note) {
        return body.replacen(note, FOURFOLD, 1);
    }
    format!("{}\n\n{HEADING}\n\n{FOURFOLD}", body.trim_end())
}

const STEPS: [(&str, &str, &str); 5] = [
    (
        "Draw a sample",
        "-- show our population and draw a sample, let user adjust population and sample size.  pick the cases.",
        "{{samples}}",
    ),
    (
        "Calculate the sample mean and standard deviation",
        "-- show the mean and SD of this sample",
        "{{statistics}}",
    ),
    (
        "Estimate the standard error",
        "-- make explicit we divide by sqrt of n",
        "{{standardError}}",
    ),
    (
        "Draw the normal curve using the sample mean and estimated standard error",
        "-- do not show sample, just draw normal curve and annotiate mean and SE",
        "{{estimatedCurve}}",
    ),
    (
        "What proportion of sample means would fall within each range?",
        "then show our 68/96/99 agai",
        "{{proportions}}",
    ),
];

fn uncertainty(body: &str) -> String {
    if body.contains("{{estimatedCurve}}") {
        return body.to_owned();
    }
    let mut text = body
        .replace("in order estimate", "in order to estimate")
        .replace("an equal probably of", "an equal probability of")
        .replace("standard error error.", "standard error.");
    if text.contains(STEPS[0].1) {
        text = text.replace("{{samples}}", "");
    }
    for (i, (heading, note, slot)) in STEPS.iter().enumerate() {
        let heading = format!("### Step {}. {heading}", i + 1);
        if text.contains(note) {
            text = text.replacen(note, slot, 1);
        } else if !text.contains(slot) {
            text = format!("{}\n\n{heading}\n\n{slot}", text.trim_end());
        } else if i == 0 && text.trim() == *slot {
            text = format!("{heading}\n\n{slot}");
        }
    }
    text.trim_end()
        .replace("### Step 1: Draw sample", "### Step 1: Draw a sample")
        .replace("### Step 2: Calculate the mean and standard error", "### Step 2: Calculate the sample mean and standard deviation")
        .replace("### Step 4: Assume its mean equals the population mean and draw normal curve using estimated mean and standard error", "### Step 4: Draw the normal curve using the sample mean and estimated standard error")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let steps = db::query!(
        "SELECT b.id, b.block_key, b.title, b.body, b.draft_title, b.draft_body
         FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key IN ('step-standard-error', 'step-quantifying-uncertainty') FOR UPDATE OF b"
    )
    .select_as::<Step>()
    .await?;
    for step in steps {
        let edit = if step.block_key == "step-standard-error" {
            standard_error
        } else {
            uncertainty
        };
        let body = edit(&step.body);
        let draft = step.draft_body.as_deref().map(edit);
        if body != step.body || draft != step.draft_body {
            db::table("content_blocks")
                .filter(col("id").eq(step.id))
                .update(values! {
                    slots: Json(crate::cms::extract_slots(&body)),
                    title: step.title.replace("normval curve", "normal curve"),
                    draft_title: step.draft_title.map(|s| s.replace("normval curve", "normal curve")),
                    body: body, draft_body: draft, updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}
