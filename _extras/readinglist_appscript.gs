// =============================================================
// Reading List → your website
// Google Apps Script for the academic website template
//
// Nothing in this file needs editing. Paste it into Apps Script, then
// use the "📚 Reading List" menu in your Google Sheet.
// Your themes, topics and study types live in the sheet's Tags tab.
// =============================================================

const CONFIG = {
  FILE_PATH:        'data/reading.json',
  SHEET_NAME:       'Reading List',
  APA_SHEET_NAME:   'APA Input',
  TAGS_SHEET_NAME:  'Tags',
  COMMIT_MSG:       'Update reading list from Google Sheet'
};

const COLUMNS = ['DOI', 'Title', 'Authors', 'Year', 'Journal', 'Theme 1', 'Theme 2',
  'Tag 1', 'Tag 2', 'Tag 3', 'Study type', 'Tag status', 'Note', 'Abstract'];

const CHECK_STATUS = 'Please check';

// ── Starting tags ────────────────────────────────────────────
// Examples that fill the Tags tab the first time. After that, the Tags tab
// is what counts, so change them there.
const STARTER_TOPICS = {
  'Research methods': ['Evidence synthesis', 'Statistics', 'Measurement & assessment', 'Qualitative methods'],
  'Open science':     ['Replication', 'Data sharing', 'Reporting guidelines'],
  'Mental health':    ['Anxiety', 'Depression', 'Interventions & treatment'],
  'Technology':       ['AI & machine learning', 'Social media', 'Online programs']
};
const STARTER_STUDY_TYPES = ['Meta-analysis', 'Systematic review', 'Scoping review', 'Review', 'RCT',
  'Feasibility', 'Qualitative', 'Methods', 'Conceptual', 'Editorial'];

// Used to suggest tags when there is no Groq key. A theme or topic that
// isn't listed here is suggested when its own name appears in the paper.
const KEYWORDS = {
  'Evidence synthesis':        ['systematic review', 'meta-analy', 'scoping review'],
  'Statistics':                ['statistic', 'regression', 'bayesian'],
  'Measurement & assessment':  ['psychometric', 'questionnaire', 'validity', 'measurement'],
  'Qualitative methods':       ['qualitative', 'thematic analysis', 'grounded theory'],
  'Replication':               ['replicat', 'reproducib'],
  'Data sharing':              ['data sharing', 'open data', 'fair principles', 'data management'],
  'Reporting guidelines':      ['reporting guideline', 'prisma', 'consort'],
  'Anxiety':                   ['anxiety', 'anxious'],
  'Depression':                ['depress'],
  'Interventions & treatment': ['intervention', 'treatment', 'therapy'],
  'AI & machine learning':     ['artificial intelligence', 'machine learning', 'language model', 'chatbot'],
  'Social media':              ['social media'],
  'Online programs':           ['online program', 'digital program', 'telehealth', 'internet-delivered'],
  'Meta-analysis':             ['meta-analy'],
  'RCT':                       ['randomis', 'randomiz', 'controlled trial'],
  'Feasibility':               ['feasibility', 'pilot study'],
  'Qualitative':               ['qualitative', 'thematic analysis', 'grounded theory'],
  'Review':                    ['review', 'overview']
};

// ── Menu ─────────────────────────────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📚 Reading List')
    .addItem('Sync to website now', 'syncReadingList')
    .addSeparator()
    .addItem('Fill in missing details', 'fillMissingDetails')
    .addItem('Tidy tags', 'tidyTags')
    .addItem('Tag with AI (rows without a Tag status)', 'tagWithAi')
    .addItem('Draft missing notes with AI', 'draftMissingNotes')
    .addSeparator()
    .addItem('Setup 1. Create the tabs', 'setupSheets')
    .addItem('Setup 2. Connect to GitHub', 'connectGitHub')
    .addItem('Setup 3. Add a Groq key (optional)', 'promptForGroqKey')
    .addToUi();
}

// Pop-ups when run from the sheet; the Execution log when run from Apps Script.
function notify_(title, message) {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.alert(title, message || '', ui.ButtonSet.OK);
  } catch (e) { Logger.log(title + (message ? ': ' + message : '')); }
}

// Runs a menu action, and shows any problem as a readable message.
function run_(action) {
  try { action(); } catch (e) { notify_('⚠️ That didn\'t work', e.message); }
}

// ── Setup 1: tabs ─────────────────────────────────────────────
// Safe to run again: it only adds what's missing.
function setupSheets() {
  run_(() => {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const list = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
    ensureColumns_(list);
    list.setFrozenRows(1);

    const input = ss.getSheetByName(CONFIG.APA_SHEET_NAME) || ss.insertSheet(CONFIG.APA_SHEET_NAME);
    if (!String(input.getRange(1, 1).getValue()).trim()) {
      input.getRange(1, 1, 1, 2).setValues([['Paste a DOI, PMID, APA reference or title here', 'Status']]).setFontWeight('bold');
      input.setColumnWidth(1, 600);
      input.setColumnWidth(2, 220);
      input.setFrozenRows(1);
    }

    const tags = ss.getSheetByName(CONFIG.TAGS_SHEET_NAME) || ss.insertSheet(CONFIG.TAGS_SHEET_NAME);
    if (!String(tags.getRange(1, 1).getValue()).trim()) writeStarterTags_(tags);
    applyDropdowns_(list);

    ScriptApp.getProjectTriggers()
      .filter(t => t.getHandlerFunction() === 'onApaEdit')
      .forEach(t => ScriptApp.deleteTrigger(t));
    ScriptApp.newTrigger('onApaEdit').forSpreadsheet(ss).onEdit().create();

    notify_('✅ Tabs ready', 'Change the examples in the Tags tab to suit your field. Next: "Setup 2. Connect to GitHub".');
  });
}

function writeStarterTags_(tags) {
  const themes = Object.keys(STARTER_TOPICS);
  const topics = themes.reduce((all, theme) => all.concat(STARTER_TOPICS[theme].map(t => [t, theme])), []);
  tags.getRange(1, 1, 1, 4).setValues([['Theme', 'Topic', 'Topic\'s theme', 'Study type']]).setFontWeight('bold');
  tags.getRange(2, 1, themes.length, 1).setValues(themes.map(t => [t]));
  tags.getRange(2, 2, topics.length, 2).setValues(topics);
  tags.getRange(2, 4, STARTER_STUDY_TYPES.length, 1).setValues(STARTER_STUDY_TYPES.map(t => [t]));
  tags.setFrozenRows(1);
}

function headersOf_(sheet) {
  const width = sheet.getLastColumn();
  if (!width) return [];
  return sheet.getRange(1, 1, 1, width).getValues()[0].map(h => String(h).trim().toLowerCase());
}

// Adds any missing columns at the end, and never moves or clears the others.
// Columns are found by name, so they can be in any order.
function ensureColumns_(sheet) {
  let headers = headersOf_(sheet);
  COLUMNS.forEach(name => {
    if (headers.indexOf(name.toLowerCase()) !== -1) return;
    sheet.getRange(1, headers.length + 1).setValue(name).setFontWeight('bold');
    headers = headers.concat(name.toLowerCase());
  });
  return headers;
}

function getListSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('There is no "' + CONFIG.SHEET_NAME + '" tab. Run "Setup 1. Create the tabs" first.');
  return sheet;
}

// Reads the Tags tab.
function getVocabulary_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.TAGS_SHEET_NAME);
  if (!sheet) throw new Error('There is no "' + CONFIG.TAGS_SHEET_NAME + '" tab. Run "Setup 1. Create the tabs" first.');
  const headers = headersOf_(sheet);
  const rows = sheet.getDataRange().getValues().slice(1);
  const read = name => {
    const c = headers.indexOf(name);
    return rows.map(row => c === -1 ? '' : String(row[c]).trim());
  };
  const topicsRaw = read('topic');
  const topicThemes = read('topic\'s theme');
  const themes = unique_(read('theme'));
  const themeOf = {};
  topicsRaw.forEach((topic, i) => {
    if (topic && themes.indexOf(topicThemes[i]) !== -1) themeOf[topic] = topicThemes[i];
  });
  return { themes: themes, topics: unique_(topicsRaw), studyTypes: unique_(read('study type')), themeOf: themeOf };
}

function unique_(list) {
  return list.filter((v, i, all) => v && all.indexOf(v) === i);
}

// Drop-down lists in the Reading List tab, taken from the Tags tab.
function applyDropdowns_(list) {
  const tags = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.TAGS_SHEET_NAME);
  if (!tags) return;
  const tagHeaders = headersOf_(tags);
  const headers = headersOf_(list);
  const rows = Math.max(list.getMaxRows() - 1, 1);
  const apply = (source, names) => {
    const from = tagHeaders.indexOf(source);
    if (from === -1) return;
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInRange(tags.getRange(2, from + 1, Math.max(tags.getMaxRows() - 1, 1), 1), true)
      .setAllowInvalid(true)
      .build();
    names.forEach(name => {
      const c = headers.indexOf(name);
      if (c !== -1) list.getRange(2, c + 1, rows, 1).setDataValidation(rule);
    });
  };
  apply('theme', ['theme 1', 'theme 2']);
  apply('topic', ['tag 1', 'tag 2', 'tag 3']);
  apply('study type', ['study type']);
}

// ── Setup 2: GitHub ───────────────────────────────────────────
function connectGitHub() {
  run_(() => {
    const ui = SpreadsheetApp.getUi();
    const ask = (title, text) => {
      const answer = ui.prompt(title, text, ui.ButtonSet.OK_CANCEL);
      return answer.getSelectedButton() === ui.Button.OK ? answer.getResponseText().trim() : '';
    };
    const repoText = ask('Connect to GitHub (1 of 2)', 'Paste the address of your website\'s repository, such as https://github.com/your-username/your-repo');
    if (!repoText) return;
    const repo = parseRepo_(repoText);
    if (!repo) throw new Error('That doesn\'t look like a repository address. It should look like https://github.com/your-username/your-repo');

    const token = ask('Connect to GitHub (2 of 2)', 'Paste your GitHub access token. It\'s saved for your Google account only, and isn\'t shown in the sheet.');
    if (!token) return;

    const res = UrlFetchApp.fetch('https://api.github.com/repos/' + repo, { headers: githubHeaders_(token), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error(githubProblem_(res, repo));

    PropertiesService.getDocumentProperties().setProperties({
      GITHUB_REPO: repo,
      GITHUB_BRANCH: JSON.parse(res.getContentText()).default_branch || 'main'
    });
    PropertiesService.getUserProperties().setProperty('GITHUB_TOKEN', token);
    notify_('✅ Connected', 'Papers will be sent to ' + repo + '. Add some in the "' + CONFIG.APA_SHEET_NAME + '" tab, then choose "Sync to website now".');
  });
}

function parseRepo_(text) {
  const match = String(text).trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .match(/^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[\/?#].*)?$/);
  return match ? match[1] + '/' + match[2] : '';
}

function githubHeaders_(token) {
  return { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
}

function githubProblem_(res, repo) {
  const code = res.getResponseCode();
  if (code === 401) return 'GitHub didn\'t accept the token. It may have expired. Make a new one, then run "Setup 2. Connect to GitHub" again.';
  if (code === 403) return 'The token isn\'t allowed to do this. It needs "Contents: Read and write" for ' + repo + '.';
  if (code === 404) return 'GitHub couldn\'t find ' + repo + '. Check the address, and that the token was made for this repository.';
  let message = res.getContentText();
  try { message = JSON.parse(message).message || message; } catch (e) {}
  return 'GitHub replied with an error (' + code + '): ' + message;
}

// ── Setup 3: Groq (optional) ──────────────────────────────────
function promptForGroqKey() {
  run_(() => {
    const ui = SpreadsheetApp.getUi();
    const answer = ui.prompt('Groq key (optional)',
      'Paste your key from console.groq.com. With a key, paper titles, abstracts and your notes are sent to Groq to suggest tags and draft notes. Leave it empty to turn this off.',
      ui.ButtonSet.OK_CANCEL);
    if (answer.getSelectedButton() !== ui.Button.OK) return;
    const key = answer.getResponseText().trim();
    const props = PropertiesService.getUserProperties();
    if (key) props.setProperty('GROQ_KEY', key); else props.deleteProperty('GROQ_KEY');
    notify_(key ? '✅ Key saved' : 'AI suggestions are off');
  });
}

function getGroqKey_() {
  return PropertiesService.getUserProperties().getProperty('GROQ_KEY') || '';
}

// ── Adding papers ─────────────────────────────────────────────
// Runs when something is typed or pasted into the APA Input tab.
function onApaEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== CONFIG.APA_SHEET_NAME || e.range.getColumn() !== 1) return;

  const first = Math.max(e.range.getRow(), 2);
  const last = e.range.getRow() + e.range.getNumRows() - 1;
  const lock = LockService.getDocumentLock();
  lock.waitLock(120000);
  try {
    for (let row = first; row <= last; row++) {
      const input = String(sheet.getRange(row, 1).getValue()).trim();
      if (!input) continue;
      const status = sheet.getRange(row, 2);
      status.setValue('Looking it up…');
      try { status.setValue(addPaper_(input)); } catch (err) { status.setValue('⚠️ ' + err.message); }
    }
  } finally { lock.releaseLock(); }
}

function addPaper_(input) {
  const doi = resolveInput_(input);
  if (!doi) return '⚠️ Couldn\'t find a DOI';

  const list = getListSheet_();
  const headers = ensureColumns_(list);
  const doiCol = headers.indexOf('doi');
  const known = list.getDataRange().getValues().slice(1);
  if (known.some(row => normalizeDoi_(row[doiCol]) === normalizeDoi_(doi))) return '⚠️ Already in your list';

  const paper = fetchPaper_(doi);
  const vocab = getVocabulary_();
  const tags = aiTag_(vocab, paper.title || input, paper.abstract, '') || suggestTags_(vocab, paper.title || input, paper.abstract);
  const values = {
    'doi': doi, 'title': paper.title, 'authors': paper.authors, 'year': paper.year,
    'journal': paper.journal, 'abstract': paper.abstract,
    'theme 1': tags.themes[0], 'theme 2': tags.themes[1],
    'tag 1': tags.topics[0], 'tag 2': tags.topics[1], 'tag 3': tags.topics[2],
    'study type': tags.studyType, 'tag status': CHECK_STATUS
  };
  const row = headers.map(name => values[name] || '');
  list.getRange(list.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  return paper.title ? '✅ Added: ' + paper.title.slice(0, 80) : '⚠️ Added, but no details were found. Fill them in by hand.';
}

function resolveInput_(text) {
  const doi = text.match(/10\.\d{4,9}\/[^\s,;\]"]+/);
  if (doi) return trimDoi_(doi[0]);
  const pmid = text.match(/^\s*(?:PMID:?\s*)?(\d{5,8})\s*$/i);
  if (pmid) return lookupPmid_(pmid[1]);
  return searchByTitle_(text);
}

// Drops punctuation that follows a DOI in a sentence, but keeps brackets that
// belong to it, such as 10.1016/S0140-6736(20)30183-5.
function trimDoi_(doi) {
  let out = doi.replace(/[.,;:"\]]+$/, '');
  while (/\)$/.test(out) && out.split(')').length > out.split('(').length) out = out.slice(0, -1).replace(/[.,;:]+$/, '');
  return out;
}

function normalizeDoi_(value) {
  return String(value || '').trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

// ── Looking papers up ─────────────────────────────────────────
function fetchJson_(url) {
  try {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    return res.getResponseCode() === 200 ? JSON.parse(res.getContentText()) : null;
  } catch (e) {
    Logger.log('Lookup failed: ' + e.message);
    return null;
  }
}

function lookupPmid_(pmid) {
  const data = fetchJson_('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + pmid);
  const ids = data?.result?.[pmid]?.articleids || [];
  return ids.find(id => id.idtype === 'doi')?.value || '';
}

function searchByTitle_(text) {
  const data = fetchJson_('https://api.crossref.org/works?rows=1&query.bibliographic=' + encodeURIComponent(text));
  return data?.message?.items?.[0]?.DOI || '';
}

// Crossref first, then Europe PMC and Semantic Scholar if there's no abstract.
function fetchPaper_(doi) {
  const w = fetchJson_('https://api.crossref.org/works/' + encodeURIComponent(doi))?.message || {};
  const people = w.author || [];
  const authors = people.slice(0, 3).map(a => a.name || (a.given ? (a.family || '') + ', ' + a.given[0] + '.' : a.family || ''));
  if (people.length > 3) authors.push('et al.');
  let abstract = cleanText_(w.abstract);
  if (!abstract) {
    const pmc = fetchJson_('https://www.ebi.ac.uk/europepmc/webservices/rest/search?resultType=core&format=json&query=' + encodeURIComponent('DOI:"' + doi + '"'));
    abstract = cleanText_(pmc?.resultList?.result?.[0]?.abstractText);
  }
  if (!abstract) {
    abstract = cleanText_(fetchJson_('https://api.semanticscholar.org/graph/v1/paper/DOI:' + encodeURIComponent(doi) + '?fields=abstract')?.abstract);
  }
  return {
    title: cleanText_(w.title?.[0]),
    authors: authors.join(', '),
    year: String(w.published?.['date-parts']?.[0]?.[0] || ''),
    journal: cleanText_(w['container-title']?.[0]),
    abstract: abstract
  };
}

// Removes web formatting, but leaves text such as "p < .05" alone.
function cleanText_(text) {
  return String(text || '')
    .replace(/<\/?[a-z][^<>]*>/gi, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Goes through every row and fills in the empty cells. To add lots of papers
// at once, paste their DOIs into the DOI column and run this.
function fillMissingDetails() {
  run_(() => {
    const list = getListSheet_();
    const headers = ensureColumns_(list);
    const data = list.getDataRange().getValues();
    const started = Date.now();
    let filled = 0, left = 0;
    for (let i = 1; i < data.length; i++) {
      const doi = normalizeDoi_(data[i][headers.indexOf('doi')]);
      const empty = ['title', 'authors', 'year', 'journal', 'abstract']
        .filter(name => !String(data[i][headers.indexOf(name)]).trim());
      if (!doi || !empty.length) continue;
      if (Date.now() - started > 4 * 60 * 1000) { left++; continue; }
      const paper = fetchPaper_(doi);
      const found = empty.filter(name => paper[name]);
      found.forEach(name => list.getRange(i + 1, headers.indexOf(name) + 1).setValue(paper[name]));
      if (found.length) filled++;
      Utilities.sleep(150);
    }
    notify_('✅ Done', filled + ' papers updated.' + (left ? ' ' + left + ' still to do, so run this again to continue.' : ''));
  });
}

// ── Tags ──────────────────────────────────────────────────────
// Sorts a paper's tags into themes, topics and a study type. If there's no
// theme, it's worked out from the topics, using the Tags tab.
function sortTags_(vocab, tags, themes) {
  const given = unique_((tags || []).map(t => String(t || '').trim()));
  const topics = given.filter(t => vocab.studyTypes.indexOf(t) === -1 && (vocab.themes.indexOf(t) === -1 || vocab.topics.indexOf(t) !== -1));
  let chosen = unique_((themes || []).map(t => String(t || '').trim()));
  if (!chosen.length) {
    chosen = unique_(topics.map(t => vocab.themeOf[t] || '').concat(given.filter(t => vocab.themes.indexOf(t) !== -1)));
  }
  return {
    themes: chosen.slice(0, 2),
    topics: topics.slice(0, 3),
    studyType: given.find(t => vocab.studyTypes.indexOf(t) !== -1) || ''
  };
}

function suggestTags_(vocab, title, abstract) {
  const text = ' ' + (title + ' ' + (abstract || '')).toLowerCase() + ' ';
  const hit = name => (KEYWORDS[name] || [name.toLowerCase()]).some(word => text.indexOf(word) !== -1);
  const studyType = vocab.studyTypes.find(hit) || '';
  return sortTags_(vocab, vocab.topics.filter(hit).slice(0, 3).concat(studyType), vocab.themes.filter(hit).slice(0, 2));
}

const TAG_COLUMNS = ['theme 1', 'theme 2', 'tag 1', 'tag 2', 'tag 3', 'study type'];

function tagValues_(tags) {
  return [tags.themes[0], tags.themes[1], tags.topics[0], tags.topics[1], tags.topics[2], tags.studyType].map(v => v || '');
}

// Moves study types into their own column, and fills in empty themes.
function tidyTags() {
  run_(() => {
    const list = getListSheet_();
    const headers = ensureColumns_(list);
    const vocab = getVocabulary_();
    const data = list.getDataRange().getValues();
    let changed = 0;
    for (let i = 1; i < data.length; i++) {
      const now = TAG_COLUMNS.map(name => String(data[i][headers.indexOf(name)]).trim());
      // The study type goes first, so one you chose yourself is kept.
      const tidy = tagValues_(sortTags_(vocab, [now[5]].filter(t => vocab.studyTypes.indexOf(t) !== -1).concat(now.slice(2, 5)), now.slice(0, 2)));
      if (now[5] && !tidy[5]) tidy[5] = now[5];
      if (tidy.join('|') === now.join('|')) continue;
      TAG_COLUMNS.forEach((name, n) => {
        if (tidy[n] !== now[n]) list.getRange(i + 1, headers.indexOf(name) + 1).setValue(tidy[n]);
      });
      changed++;
    }
    applyDropdowns_(list);
    notify_('✅ Tags tidied', changed + ' papers updated.');
  });
}

// Chooses tags for rows with an empty Tag status, using only the Tags tab.
// Changed cells turn yellow. Rows with any Tag status are left alone.
function tagWithAi() {
  run_(() => {
    if (!getGroqKey_()) throw new Error('This needs a Groq key. Add one with "Setup 3. Add a Groq key (optional)".');
    const list = getListSheet_();
    const headers = ensureColumns_(list);
    const vocab = getVocabulary_();
    const data = list.getDataRange().getValues();
    const get = (row, name) => String(row[headers.indexOf(name)]).trim();
    const started = Date.now();
    let done = 0, failed = 0, left = 0;
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!get(row, 'title') || get(row, 'tag status')) continue;
      if (Date.now() - started > 4 * 60 * 1000) { left++; continue; }
      const tags = aiTag_(vocab, get(row, 'title'), get(row, 'abstract'), get(row, 'note'));
      if (!tags) { failed++; continue; }
      tagValues_(tags).forEach((value, n) => {
        if (value === get(row, TAG_COLUMNS[n])) return;
        list.getRange(i + 1, headers.indexOf(TAG_COLUMNS[n]) + 1).setValue(value).setBackground('#fff4c2');
      });
      list.getRange(i + 1, headers.indexOf('tag status') + 1).setValue(CHECK_STATUS);
      done++;
      Utilities.sleep(300);
    }
    notify_('✅ Tagged', done + ' papers tagged. Please check the yellow cells.' +
      (failed ? ' ' + failed + ' couldn\'t be tagged, so try again later.' : '') +
      (left ? ' ' + left + ' still to do, so run this again to continue.' : ''));
  });
}

function aiTag_(vocab, title, abstract, note) {
  if (!getGroqKey_()) return null;
  const topics = vocab.topics.map(t => vocab.themeOf[t] ? t + ' (' + vocab.themeOf[t] + ')' : t).join('; ');
  const reply = askGroq_(
    'You tag papers for an academic reading list. Choose ONLY from these lists, copying labels exactly.\n\n' +
    'THEMES (choose 1, or 2 only if the paper is clearly about both):\n' + vocab.themes.join('; ') + '\n\n' +
    'TOPICS (choose 1 to 3; the theme each belongs to is in brackets, leave the brackets out of your reply):\n' + topics + '\n\n' +
    'STUDY TYPES (choose 1, or "" if none fits):\n' + vocab.studyTypes.join('; ') + '\n\n' +
    'Paper title: ' + title + '\n' +
    (abstract ? 'Abstract: ' + abstract.slice(0, 1500) + '\n' : '') +
    (note ? 'Reader\'s note: ' + note.slice(0, 600) + '\n' : '') +
    '\nReply with JSON only: {"themes": [...], "topics": [...], "studyType": "..."}', 0, true);
  return parseAiTags_(vocab, reply);
}

// Keeps only labels from the Tags tab, so a bad reply can't add anything else.
function parseAiTags_(vocab, reply) {
  let data;
  try { data = JSON.parse(String(reply || '').replace(/^```(?:json)?|```$/g, '').trim()); } catch (e) { return null; }
  if (!data) return null;
  const keep = (list, allowed) => unique_([].concat(list || []).map(v => String(v).trim())).filter(v => allowed.indexOf(v) !== -1);
  const themes = keep(data.themes, vocab.themes);
  const topics = keep(data.topics, vocab.topics).slice(0, 3);
  if (!themes.length && !topics.length) return null;
  return sortTags_(vocab, topics.concat(keep(data.studyType, vocab.studyTypes)), themes);
}

// ── Notes ─────────────────────────────────────────────────────
function draftMissingNotes() {
  run_(() => {
    if (!getGroqKey_()) throw new Error('This needs a Groq key. Add one with "Setup 3. Add a Groq key (optional)".');
    const list = getListSheet_();
    const headers = ensureColumns_(list);
    const data = list.getDataRange().getValues();
    const get = (row, name) => String(row[headers.indexOf(name)]).trim();
    const started = Date.now();
    let done = 0, left = 0;
    for (let i = 1; i < data.length; i++) {
      // Without an abstract, the AI could only guess what the paper found.
      if (get(data[i], 'note') || !get(data[i], 'title') || !get(data[i], 'abstract')) continue;
      if (Date.now() - started > 4 * 60 * 1000) { left++; continue; }
      const note = askGroq_(
        'Write a 2-sentence note about this paper for an academic reading list. Use plain sentences with no formatting. ' +
        'Say what the paper does, then why it is worth reading. Only use what the abstract says.\n\n' +
        'Title: ' + get(data[i], 'title') + '\nAbstract: ' + get(data[i], 'abstract').slice(0, 3000), 0.5, false);
      if (!note) continue;
      list.getRange(i + 1, headers.indexOf('note') + 1).setValue(note).setBackground('#fff4c2');
      done++;
      Utilities.sleep(300);
    }
    notify_('✅ Notes drafted', done + ' notes written. Please read and edit the yellow cells before syncing.' +
      (left ? ' ' + left + ' still to do, so run this again to continue.' : ''));
  });
}

// ── Groq ──────────────────────────────────────────────────────
// Groq retires models over time, so this asks which ones are available and
// takes the first match.
const MODEL_PREFERENCES = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
let model_ = '';

function pickModel_() {
  if (model_) return model_;
  let available = [];
  try {
    const res = UrlFetchApp.fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + getGroqKey_() }, muteHttpExceptions: true });
    if (res.getResponseCode() === 200) available = (JSON.parse(res.getContentText()).data || []).map(m => m.id);
  } catch (e) { Logger.log('Groq models: ' + e.message); }
  model_ = MODEL_PREFERENCES.find(m => available.indexOf(m) !== -1)
    || available.find(m => /llama|gpt-oss|qwen/i.test(m) && !/guard|whisper|tts|vision/i.test(m))
    || MODEL_PREFERENCES[0];
  return model_;
}

function askGroq_(prompt, temperature, json) {
  const payload = { model: pickModel_(), messages: [{ role: 'user', content: prompt }], max_tokens: 1000, temperature: temperature };
  if (json) payload.response_format = { type: 'json_object' };
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'post', contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + getGroqKey_() },
        payload: JSON.stringify(payload), muteHttpExceptions: true
      });
      const code = res.getResponseCode();
      if (code === 200) return (JSON.parse(res.getContentText()).choices?.[0]?.message?.content || '').trim();
      if (code !== 429) { Logger.log('Groq error ' + code + ': ' + res.getContentText().slice(0, 500)); return ''; }
      // Too many requests: wait as long as Groq asks, then try again.
      const wait = res.getContentText().match(/try again in ([\d.]+)(ms|s)/);
      Utilities.sleep(Math.min((wait ? Number(wait[1]) * (wait[2] === 'ms' ? 1 : 1000) : 10000) + 500, 30000));
    }
  } catch (e) { Logger.log('Groq error: ' + e.message); }
  return '';
}

// ── Sync to the website ───────────────────────────────────────
function buildEntries_() {
  const list = getListSheet_();
  const headers = headersOf_(list);
  if (headers.indexOf('doi') === -1) throw new Error('The Reading List tab needs a DOI column. Run "Setup 1. Create the tabs".');
  const vocab = getVocabulary_();
  const seen = {};
  const entries = [];
  list.getDataRange().getValues().slice(1).forEach(row => {
    const get = name => headers.indexOf(name) === -1 ? '' : cleanText_(row[headers.indexOf(name)]);
    const doi = normalizeDoi_(get('doi'));
    if (!doi || seen[doi]) return;
    seen[doi] = true;
    const entry = { doi: doi };
    ['title', 'authors', 'year', 'journal', 'note', 'abstract'].forEach(name => { if (get(name)) entry[name] = get(name); });
    const tags = sortTags_(vocab, [get('tag 1'), get('tag 2'), get('tag 3')], [get('theme 1'), get('theme 2')]);
    if (tags.themes.length) entry.themes = tags.themes;
    if (tags.topics.length) entry.tags = tags.topics;
    const studyType = get('study type') || tags.studyType;
    if (studyType) entry.studyType = studyType;
    entries.push(entry);
  });
  return entries;
}

function syncReadingList() {
  run_(() => {
    const settings = PropertiesService.getDocumentProperties().getProperties();
    const token = PropertiesService.getUserProperties().getProperty('GITHUB_TOKEN');
    if (!settings.GITHUB_REPO || !token) throw new Error('This sheet isn\'t connected yet. Run "Setup 2. Connect to GitHub" first.');
    const entries = buildEntries_();
    if (!entries.length) throw new Error('There are no papers to send yet.');

    const url = 'https://api.github.com/repos/' + settings.GITHUB_REPO + '/contents/' + CONFIG.FILE_PATH;
    const content = Utilities.base64Encode(JSON.stringify(entries, null, 2) + '\n', Utilities.Charset.UTF_8);
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = UrlFetchApp.fetch(url + '?ref=' + encodeURIComponent(settings.GITHUB_BRANCH), { headers: githubHeaders_(token), muteHttpExceptions: true });
      const code = current.getResponseCode();
      if (code !== 200 && code !== 404) throw new Error(githubProblem_(current, settings.GITHUB_REPO));
      const payload = { message: CONFIG.COMMIT_MSG, content: content, branch: settings.GITHUB_BRANCH };
      if (code === 200) payload.sha = JSON.parse(current.getContentText()).sha;
      const res = UrlFetchApp.fetch(url, {
        method: 'put', contentType: 'application/json', headers: githubHeaders_(token),
        payload: JSON.stringify(payload), muteHttpExceptions: true
      });
      const result = res.getResponseCode();
      if (result === 200 || result === 201) {
        notify_('✅ Sent to your website', entries.length + ' papers. Your site updates in a few minutes.');
        return;
      }
      // 409 means the file changed in between, so read it again and retry once.
      if (result !== 409 || attempt) throw new Error(githubProblem_(res, settings.GITHUB_REPO));
    }
  });
}
