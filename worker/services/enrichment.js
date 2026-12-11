import * as cheerio from 'cheerio';
import axios from 'axios';
import { createHash } from 'node:crypto';
import { fetchPublicPage, publicUrl } from '../../shared/network.js';
import { INSUFFICIENT_RESEARCH_EVIDENCE } from '../../shared/report.js';

const researchPath = /^\/(?:about|industr(?:y|ies)|products?|pricing|services?|solutions?|tech(?:nology|nologies)|use-cases)(?:\/|$)/i;
const commonWords = new Set('about and are before buyer company could evaluating for from has have hypothetical its needs our public should specific still support than that the their them these this verify was were what when where which who will with would you your'.split(' '));
const words = value => (value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])
  .map(word => word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
const phrases = tokens => tokens.slice(1).map((word, index) => `${tokens[index]} ${word}`);

function challengeRelevance(lead) {
  const companyWords = new Set(words(lead.companyName || ''));
  const challenge = [lead.painPoints || '', ...(lead.challengeTags || [])].map(words);
  const challengeWords = new Set(challenge.flat().filter(word => !commonWords.has(word) && !companyWords.has(word)));
  const challengePhrases = new Set(challenge.flatMap(phrases).filter(phrase => phrase.split(' ').every(word => challengeWords.has(word))));
  const acronymAliases = new Set([...challengeWords].flatMap(word => word.match(/^([a-z]{3,})\d+$/)?.[1] ?? []));
  return value => {
    const tokens = words(value);
    const wordMatches = [...new Set(tokens)].reduce((score, word) =>
      score + (challengeWords.has(word) ? 1 : acronymAliases.has(word) ? 0.5 : 0), 0);
    const phraseMatches = [...new Set(phrases(tokens))].filter(phrase => challengePhrases.has(phrase)).length;
    return wordMatches + 2 * phraseMatches;
  };
}

function canonicalPage(input) {
  const url = new URL(input);
  url.search = '';
  url.hash = '';
  return url;
}

function rankLinks(page, relevance) {
  const entry = canonicalPage(page.url);
  const links = new Map();
  for (const link of page.links) {
    if (!link) continue;
    const url = canonicalPage(link);
    if (url.origin !== entry.origin || url.href === entry.href || !researchPath.test(url.pathname) ||
      /\.(?!html?$)[a-z\d]+$/i.test(url.pathname)) continue;
    const score = relevance(url.pathname) + relevance(page.linkLabels?.[link] || '');
    links.set(url.href, Math.max(links.get(url.href) ?? 0, score));
  }
  return [...links].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([url]) => url);
}

function rankPassages(text, relevance) {
  const sentences = new Intl.Segmenter(undefined, { granularity: 'sentence' });
  return text.split('\n')
    .flatMap(line => line.length <= 400 ? [line] : Array.from(sentences.segment(line), part => part.segment.trim()))
    .map(line => {
      const wordCount = line.split(/\s+/).length;
      const score = line.length >= 45 && wordCount >= 8 ? relevance(line) / Math.sqrt(Math.max(12, wordCount)) : 0;
      return { line, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ line }) => line)
    .join('\n');
}

export function extractPage(html, url) {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim().slice(0, 200);
  const description = $('meta[name="description"]').attr('content')?.slice(0, 500) || '';
  const scripts = $('script[src]').map((_, el) => $(el).attr('src')).get().join(' ').toLowerCase();
  const techStack = [['_next/', 'Next.js'], ['wp-content','WordPress'], ['shopify','Shopify']].filter(([hint]) => scripts.includes(hint)).map(([, name]) => name);
  const links = [];
  const linkLabels = Object.create(null);
  $('a[href]').each((_, el) => {
    try {
      const href = new URL($(el).attr('href'), url).href;
      links.push(href);
      const label = $(el).text().trim().slice(0, 200);
      if (label) linkLabels[href] = label;
    } catch { /* Ignore unusable links. */ }
  });
  $('script,style,noscript,iframe,nav,footer,svg,form,button,dialog,[hidden],[aria-hidden="true"],[role="navigation"],[role="banner"],[role="menu"],[role="dialog"]').remove();
  $('header').filter((_, el) => !$(el).parents('main,article,[role="main"]').length).remove();
  const main = $('main,[role="main"]').first();
  const content = main.length ? main : $('body');
  const headline = content.find('h1').first().text().trim().slice(0, 300);
  const paragraphBreak = '\u2029';
  content.find('p,li,h1,h2,h3,h4,h5,h6,section,article,div,blockquote,br').before(paragraphBreak).after(paragraphBreak);
  const lines = content.text().split(paragraphBreak).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = [...new Set(lines)].join('\n').slice(0, 12000);
  return { title, description, headline, markdown: text, techStack, links, linkLabels, url };
}

export async function scrapeWebsite(input) {
  const { html, url } = await fetchPublicPage(input);
  return extractPage(html, url);
}

export async function enrich(lead, scrape = scrapeWebsite) {
  const entryPage = publicUrl(lead.website.startsWith('http') ? lead.website : `https://${lead.website}`);
  entryPage.search = '';
  entryPage.hash = '';
  const rootDomain = entryPage.origin;
  const first = await scrape(entryPage.href);
  const rootHost = new URL(first.url).hostname.replace(/^www\./, '');
  // An unrelated redirect must not silently become the researched company.
  if (rootHost !== new URL(rootDomain).hostname.replace(/^www\./, '')) throw new Error('Company website redirects to a different domain; identity review required');
  const relevance = challengeRelevance(lead);
  const extra = await Promise.allSettled(rankLinks(first, relevance).map(scrape));
  const pages = [...new Map([first, ...extra.filter(r => r.status === 'fulfilled').map(r => r.value)]
    .filter(p => p.markdown.length >= 80 && new URL(p.url).hostname.replace(/^www\./, '') === rootHost)
    .map(p => [canonicalPage(p.url).href, p])).values()];
  if (!pages.length || pages.reduce((n, p) => n + p.markdown.length, 0) < 250) throw new Error(INSUFFICIENT_RESEARCH_EVIDENCE);
  const sources = pages.map(p => ({ id: createHash('sha256').update(p.url).digest('hex').slice(0, 12), url: p.url,
    title: p.title || lead.companyName, excerpt: rankPassages(p.markdown, relevance).slice(0, 8000), retrievedAt: new Date().toISOString(), publishedAt: null }));
  return { rootDomain, companyName: lead.companyName, industry: lead.industry, employeeRange: lead.companySize,
    companyTier: 'source-only', description: first.description, websiteSummary: sources.map(s => s.excerpt).join('\n'),
    techStack: [...new Set(pages.flatMap(p => p.techStack))], recentNews: [], logo: null, sources,
    rawContext: JSON.stringify(sources), validation: { valid: true, issues: [] } };
}

// Search hints are not evidence until the returned source has been fetched and identity checked.
export async function fetchDuckDuckGoRaw(query) {
  const { data } = await axios.get('https://api.duckduckgo.com/', { params: { q: query, format: 'json', no_html: 1 }, timeout: 6000, maxRedirects: 0 });
  return data?.AbstractText || '';
}

export async function fetchDuckDuckGo(companyName) {
  return { abstract: await fetchDuckDuckGoRaw(companyName).catch(() => ''), recentNews: [] };
}
