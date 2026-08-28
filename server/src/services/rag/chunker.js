const crypto = require('crypto');

/**
 * Approximate token counter (4 characters or 0.75 words per token)
 */
const estimateTokenCount = (text) => {
  if (!text) return 0;
  const words = text.trim().split(/\s+/).filter(Boolean);
  return Math.max(1, Math.round(words.length * 1.3));
};

/**
 * Computes deterministic SHA-256 hash slice for chunk identity
 */
const computeContentHash = (content) => {
  return crypto.createHash('sha256').update(content.trim()).digest('hex').slice(0, 16);
};

/**
 * Extracts the closest section header if text contains Markdown or title formatting
 */
const extractSectionHeader = (text) => {
  const match = text.match(/^(?:#+\s*|Section\s*\d+:?\s*|Chapter\s*\d+:?\s*)([^\n]+)/im);
  if (match && match[1]) {
    return match[1].trim();
  }
  return '';
};

/**
 * Recursive text splitting engine
 */
const splitTextRecursively = (text, maxWords, overlapWords) => {
  const separators = ['\n\n', '\n', '. ', '? ', '! ', '; ', ' ', ''];

  const split = (currentText, currentSeparators) => {
    const words = currentText.trim().split(/\s+/).filter(Boolean);
    if (words.length <= maxWords || currentSeparators.length === 0) {
      return [currentText.trim()];
    }

    const separator = currentSeparators[0];
    const remainingSeparators = currentSeparators.slice(1);

    const parts = currentText.split(separator);
    const chunks = [];
    let currentChunk = '';

    for (const part of parts) {
      if (!part.trim()) continue;

      const testChunk = currentChunk ? `${currentChunk}${separator}${part}` : part;
      const testWordCount = testChunk.trim().split(/\s+/).filter(Boolean).length;

      if (testWordCount <= maxWords) {
        currentChunk = testChunk;
      } else {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
          // Create overlap from trailing words of currentChunk
          const currentWords = currentChunk.trim().split(/\s+/).filter(Boolean);
          const overlapSlice = currentWords.slice(-overlapWords).join(' ');
          currentChunk = `${overlapSlice}${separator}${part}`;
        } else {
          // If a single part exceeds maxWords, split using next separator
          const subChunks = split(part, remainingSeparators);
          chunks.push(...subChunks);
        }
      }
    }

    if (currentChunk && currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks.filter(Boolean);
  };

  return split(text, separators);
};

/**
 * Main chunking function producing deterministic DocumentChunk objects
 */
const chunkDocument = ({ documentId, text, chunkSize = 500, chunkOverlap = 50, metadata = {} }) => {
  if (!text || !text.trim()) {
    return [];
  }

  const rawChunks = splitTextRecursively(text, chunkSize, chunkOverlap);
  let currentHeader = '';

  return rawChunks.map((content, chunkIndex) => {
    const detectedHeader = extractSectionHeader(content);
    if (detectedHeader) {
      currentHeader = detectedHeader;
    }

    const tokenCount = estimateTokenCount(content);
    const hash = computeContentHash(content);
    const chunkId = `${documentId}_${chunkIndex}_${hash}`;

    return {
      chunkId,
      chunkIndex,
      content,
      tokenCount,
      metadata: {
        documentName: metadata.documentName || 'Unknown Document',
        sourceType: metadata.sourceType || 'raw_text',
        sectionHeader: currentHeader,
        pageNumber: metadata.pageNumber || null,
      },
    };
  });
};

module.exports = {
  chunkDocument,
  estimateTokenCount,
  computeContentHash,
};
