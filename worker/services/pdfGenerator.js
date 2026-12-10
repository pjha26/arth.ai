import puppeteer from "puppeteer";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { SOURCE_BRIEF_STATUS, SOURCE_BRIEF_NOTE } from "../../shared/status.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Generates a PDF report Buffer using Puppeteer.
 * Renders the HTML template with injected lead/report data.
 */
export async function generatePDF(lead, enriched, report) {
  const template = report.verificationStatus === SOURCE_BRIEF_STATUS
    ? sourceBriefHtml(lead.companyName, report.sources)
    : report.analysisScope === 'focused_recovery' || report.claims?.length === 0
      ? focusedBriefHtml(lead.companyName, report)
      : injectData(readFileSync(join(__dirname, "../templates/report.html"), "utf-8"), lead, enriched, report);

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", req => void req.abort());
    await page.setContent(template, { waitUntil: "domcontentloaded", timeout: 10000 });
    await page.emulateMediaType("screen");

    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });

    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

function sourceBriefHtml(company, sources) {
  return briefDocument(company, 'Source brief', SOURCE_BRIEF_NOTE, sources.map(source => `<section><h2>${escapeHtml(source.title || source.url)}</h2>
      <p>${escapeHtml(source.url)}</p><p>Retrieved ${escapeHtml(source.retrievedAt)}</p>
      <p><q>${escapeHtml(source.excerpt.slice(0,1600))}</q></p></section>`).join(''));
}

function briefDocument(company, title, summary, sections) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>body{margin:40px;font:14px/1.5 Arial,sans-serif;color:#17253a}
    section{break-inside:avoid;border-top:1px solid #aaa;margin-top:20px}p{overflow-wrap:anywhere}</style>
    <body><h1>${escapeHtml(company)} · ${escapeHtml(title)}</h1><p>${escapeHtml(summary)}</p>${sections}</body></html>`;
}

function focusedEvidenceHtml(report) {
  return (report.claims || []).map(claim => {
    const source = report.sources?.find(item => item.id === claim.sourceId);
    return `<section>${claim.focus ? `<p>${escapeHtml(claim.focus)}</p>` : ''}${claim.text !== claim.quote ? `<h3>${escapeHtml(claim.text)}</h3>` : ''}
      <p><q>${escapeHtml(claim.quote)}</q></p>${source ? `<p>${escapeHtml(source.title || source.url)} · ${escapeHtml(source.url)}</p><p>Retrieved ${escapeHtml(source.retrievedAt)}</p>` : ''}</section>`;
  }).join('');
}

function evidenceGapsHtml(report) {
  if (!report.evidenceGaps?.length) return '';
  return `<h2>What the evidence doesn’t answer</h2><ul>${report.evidenceGaps.map(gap => `<li><strong>${escapeHtml(gap.focus)}</strong> — ${escapeHtml(gap.question)}</li>`).join('')}</ul>`;
}

function focusedBriefHtml(company, report) {
  const steps = report.recommendedNextSteps.map(step => `<li><strong>${escapeHtml(step.focus)} — ${escapeHtml(step.content)}</strong><p>${escapeHtml(step.reasoning)}</p></li>`).join('');
  const evidence = report.claims.length ? `<h2>Findings and evidence</h2>${focusedEvidenceHtml(report)}`
    : `<h2>Sources reviewed</h2><ul>${report.sources.map(item => `<li>${escapeHtml(item.title)} — ${escapeHtml(item.url)}</li>`).join('')}</ul>`;
  return briefDocument(company, 'Focused research brief', report.executiveSummary,
    `${evidenceGapsHtml(report)}${evidence}<h2>Recommended next steps</h2><ol>${steps}</ol><p>${escapeHtml(report.verificationNote)}</p>`);
}

function toTitleCase(str) {
  if (!str) return "";
  return str.replace(/\w\S*/g, function(txt) {
    return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
  });
}

function injectData(template, lead, enriched, report) {
  const date = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const scores = report.auditScores ?? {};
  if (!report.auditScores) {
    template = template.replace(/<!-- READINESS_START -->[\s\S]*?<!-- READINESS_END -->/, '<p>Readiness scores were not assessed.</p>');
  }
  const companyName = toTitleCase(lead.companyName);

  function cleanDisplayUrl(urlString) {
    if (!urlString) return "";
    try {
      const url = new URL(urlString.startsWith('http') ? urlString : `https://${urlString}`);
      return `${url.hostname.replace(/^www\./, '')}${url.pathname === '/' ? '' : url.pathname}`;
    } catch {
      return urlString;
    }
  }

  function sanitizeVerificationText(text) { return text; }

  const painPointsHtml = (report.painPoints || [])
    .slice(0, 3)
    .map(
      (p) => `
    <div class="card pain-card">
      <div class="pain-icon">⚡</div>
      <div class="pain-text">${escapeHtml(sanitizeVerificationText(p.text || p))}</div>
    </div>`
    )
    .join("");

  const opportunitiesHtml = (report.aiOpportunities || [])
    .map(
      (opp, i) => {
        // Enforce medium impact for low confidence items
        let impact = opp.impact?.toUpperCase();
        if (impact && opp.confidence != null && opp.confidence < 0.5) {
          impact = 'MEDIUM';
        }

        const borderClass = impact === 'HIGH' ? 'high' : 'medium';
        return `
    <div class="card opp-card ${borderClass}">
      <div class="opp-num">${String(i + 1).padStart(2, "0")}</div>
      <div class="opp-content">
        <div class="opp-title">${escapeHtml(sanitizeVerificationText(opp.title))}</div>
        <div class="opp-desc">${escapeHtml(sanitizeVerificationText(opp.description))}</div>
      </div>
      ${impact ? `<div class="impact-badge ${borderClass}">${escapeHtml(impact)} IMPACT</div>` : ''}
    </div>`;
      }
    )
    .join("");

  const stepsHtml = (report.recommendedNextSteps || [])
    .map(
      (step, i) => `
    <div class="card step-card">
      <div class="step-num">${i + 1}</div>
      <div class="step-text">${step.focus ? `${escapeHtml(step.focus)} — ` : ''}${escapeHtml(step.content || step)}${step.reasoning ? `<p>${escapeHtml(step.reasoning)}</p>` : ''}</div>
    </div>`
    )
    .join("");

  const logoHtml = enriched.logo
    ? `<img src="${enriched.logo}" alt="${escapeHtml(companyName)} logo" onerror="this.style.display='none'" />`
    : `<div>${companyName.slice(0, 2).toUpperCase()}</div>`;

  const renderMetaItem = (label, value) => {
    if (!value || value.toLowerCase() === 'unknown') return '';
    return `<div class="meta-item"><div class="meta-label">${label}</div><div class="meta-value">${escapeHtml(value)}</div></div>`;
  };

  const metaItems = [
    renderMetaItem('Industry', lead.industry),
    renderMetaItem('Company Size', lead.companySize),
    renderMetaItem('Report Date', date)
  ].filter(Boolean).join('');
  const metaStripHtml = metaItems ? `<div class="meta-strip">${metaItems}</div>` : '';

  return template
    .replace(/\{\{COMPANY_NAME\}\}/g, escapeHtml(companyName))
    .replace(/\{\{FULL_NAME\}\}/g, escapeHtml(lead.fullName))
    .replace(/\{\{EMAIL\}\}/g, escapeHtml(lead.email))
    .replace(/\{\{WEBSITE\}\}/g, escapeHtml(cleanDisplayUrl(lead.website)))
    .replace(/\{\{META_STRIP_HTML\}\}/g, metaStripHtml)
    .replace(/\{\{LOGO_HTML\}\}/g, logoHtml)
    .replace(/\{\{EXECUTIVE_SUMMARY\}\}/g, escapeHtml(report.executiveSummary))
    .replace(/\{\{MARKET_POSITION\}\}/g, escapeHtml(report.marketPosition?.content || report.marketPosition))
    .replace(/\{\{DIGITAL_PRESENCE\}\}/g, escapeHtml(report.digitalPresence))
    .replace(/\{\{PAIN_POINTS_HTML\}\}/g, painPointsHtml)
    .replace(/\{\{OPPORTUNITIES_HTML\}\}/g, opportunitiesHtml)
    .replace(/\{\{STEPS_HTML\}\}/g, stepsHtml)
    .replace(/\{\{SCORE_DIGITAL\}\}/g, scores.digitalReadiness || 0)
    .replace(/\{\{STYLE_DIGITAL\}\}/g, `style="width: ${(scores.digitalReadiness || 0) * 10}%;"`)
    .replace(/\{\{SCORE_AUTOMATION\}\}/g, scores.automationPotential || 0)
    .replace(/\{\{STYLE_AUTOMATION\}\}/g, `style="width: ${(scores.automationPotential || 0) * 10}%;"`)
    .replace(/\{\{SCORE_GROWTH\}\}/g, scores.growthIndex || 0)
    .replace(/\{\{STYLE_GROWTH\}\}/g, `style="width: ${(scores.growthIndex || 0) * 10}%;"`)
    .replace(
      /\{\{SCORE_OVERALL\}\}/g,
      Math.round(
        ((scores.digitalReadiness || 0) + (scores.automationPotential || 0) + (scores.growthIndex || 0)) / 3
      )
    )
    .replace(/\{\{REASON_DIGITAL\}\}/g, escapeHtml(scores.digitalReadinessReason || ""))
    .replace(/\{\{REASON_AUTOMATION\}\}/g, escapeHtml(scores.automationPotentialReason || ""))
    .replace(/\{\{REASON_GROWTH\}\}/g, escapeHtml(scores.growthIndexReason || ""))
    .replace("</body>", `<section style="padding:32px;page-break-before:always;font-family:Arial;font-size:12px"><h2>Evidence and limits</h2><p>${escapeHtml(report.verificationNote || "AI assessments, not measured performance.")}</p>${focusedEvidenceHtml(report) || (report.sources || []).map(s => `<h3>[${escapeHtml(s.id)}] ${escapeHtml(s.title)}</h3><p>${escapeHtml(s.url)}</p><p>Retrieved: ${escapeHtml(s.retrievedAt)}. Publication date: ${escapeHtml(s.publishedAt || "Not established")}</p><p>${escapeHtml(s.excerpt.slice(0,1600))}</p>`).join("")}${evidenceGapsHtml(report)}</section></body>`);
}

function escapeHtml(str) {
  if (typeof str !== "string") return String(str ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
