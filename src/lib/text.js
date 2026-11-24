/**
 * Turns Confluence storage format (XHTML) and Jira's Atlassian Document
 * Format (ADF) into plain text the Rovo agent can read.
 */

const NAMED_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ndash;': '-',
  '&mdash;': '-',
  '&rsquo;': "'",
  '&lsquo;': "'",
  '&rdquo;': '"',
  '&ldquo;': '"',
};

function decodeEntity(entity) {
  const named = NAMED_ENTITIES[entity.toLowerCase()];
  if (named !== undefined) return named;
  const numeric = entity.match(/^&#(x?)([0-9a-f]+);$/i);
  if (!numeric) return ' ';
  try {
    return String.fromCodePoint(parseInt(numeric[2], numeric[1] ? 16 : 10));
  } catch {
    return ' ';
  }
}

/** Confluence storage-format HTML to plain text, keeping paragraph breaks. */
export function storageToText(html = '') {
  return html
    .replace(/<\/(p|h[1-6]|li|tr|div|blockquote|pre|ac:task)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<t[dh][^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z0-9#]+;/gi, decodeEntity)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const BLOCK_NODES = new Set([
  'paragraph', 'heading', 'blockquote', 'codeBlock', 'tableRow', 'panel', 'rule', 'mediaSingle',
]);

/** Jira ADF document (or any ADF node) to plain text. */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  switch (node.type) {
    case 'text':
      return node.text ?? '';
    case 'hardBreak':
      return '\n';
    case 'mention':
      return node.attrs?.text ?? '';
    case 'emoji':
      return node.attrs?.text ?? '';
    case 'inlineCard':
      return node.attrs?.url ?? '';
    default:
      break;
  }
  const children = (node.content ?? []).map(adfToText).join('');
  if (node.type === 'listItem') return `- ${children.trim()}\n`;
  if (node.type === 'tableCell' || node.type === 'tableHeader') return ` | ${children.trim()}`;
  return BLOCK_NODES.has(node.type) ? `${children}\n` : children;
}

/** Cuts text to a maximum length and says whether anything was cut. */
export function truncate(text, max) {
  if (text.length <= max) return { text, truncated: false };
  return { text: `${text.slice(0, max)}\n[...truncated]`, truncated: true };
}
