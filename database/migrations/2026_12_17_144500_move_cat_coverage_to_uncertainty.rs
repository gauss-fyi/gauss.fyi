use laravel::db::{self, Json, Transaction, col, values};

const INTRO: &str = "The standard deviation of the sampling distribution is called the **standard error**.";
const OLD_SECTION: &str = "### Standard errors and the normal curve

Because sampling distributions produce normal curves, and normal curves are probability distributions, we can then use standard errors to describe the uncertainty of any sample statistic.

Consider....";
const FORMULA: &str = r"Here we know the population standard deviation $\sigma$ because we have distances for every cat in the village. To get the standard error of the mean, we divide $\sigma$ by the square root of the number of cats in each sample.

{{samples}}

:::details Why do we divide by the square root of the sample size?

When we add up the distances for $n$ independent cats, their variances add up, too. Each distance has variance $\sigma^2$, so the sum has variance $n\sigma^2$.

To get the mean, we divide the sum by $n$. That divides its variance by $n^2$.

$$\mathrm{Var}(\bar X)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}{n}$$

The standard error is the square root of that variance.

$$\mathrm{SE}(\bar X)=\sqrt{\frac{\sigma^2}{n}}=\frac{\sigma}{\sqrt n}$$

:::";
const COVERAGE: &str = r"### Standard errors and the normal curve

How often does a sample mean fall within one standard error of the population mean? If the sampling distribution is approximately normal, we expect about 68% of sample means to fall in that range.

{{ranges}}

### How close is the normal approximation?

{{coverage}}

### Estimating the standard error from one sample";

fn standard_error(body: &str) -> String {
    if body.contains(":::details Why do we divide") {
        return body.to_owned();
    }
    let text = body
        .replace(OLD_SECTION, "")
        .replace("### How close is the normal approximation?\n\n{{coverage}}", "")
        .replace("{{coverage}}", "")
        .replace("sample-base estimate", "sample-based estimate");
    let Some((before, after)) = text.split_once("{{samples}}") else {
        return text;
    };
    let intro = if before.trim().is_empty() {
        INTRO
    } else {
        before.trim_end()
    };
    format!("{intro}\n\n{FORMULA}\n\n{}", after.trim_start())
        .trim_end()
        .to_owned()
}

fn uncertainty(body: &str) -> String {
    if body.contains("{{ranges}}") {
        return body.to_owned();
    }
    let text = body
        .replace("As long as our sample is truly random (meaning every member of the population has an equal probability of being selected), our estimates are theoretically unbiased.", "With a simple random sample, the sample mean is an unbiased estimate of the population mean.")
        .replace("### Step 3: Calculate standard error", "### Step 3: Estimate the standard error");
    let text = text.replace(
        "{{standardError}}",
        r"We use the sample standard deviation $s$ in place of the population standard deviation $\sigma$.

{{standardError}}",
    );
    format!("{COVERAGE}\n\n{text}")
}

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let steps = db::query!(
        "SELECT b.id, b.block_key, b.body, b.draft_body FROM content_blocks b
         JOIN concept_pages p ON p.id = b.concept_page_id
         JOIN concepts c ON c.id = p.concept_id
         WHERE c.slug = 'sampling-distribution' AND p.slug = 'sample-means'
           AND b.block_key IN ('step-standard-error', 'step-quantifying-uncertainty') FOR UPDATE OF b"
    )
    .select_as::<(i64, String, String, Option<String>)>()
    .await?;
    for (id, key, body, draft) in steps {
        let edit = if key == "step-standard-error" {
            standard_error
        } else {
            uncertainty
        };
        let updated = edit(&body);
        let updated_draft = draft.as_deref().map(edit);
        if updated != body || updated_draft != draft {
            db::table("content_blocks")
                .filter(col("id").eq(id))
                .update(values! {
                    slots: Json(crate::cms::extract_slots(&updated)),
                    body: updated, draft_body: updated_draft, updated_at: laravel::now(),
                })
                .await?;
        }
    }
    Ok(())
}
