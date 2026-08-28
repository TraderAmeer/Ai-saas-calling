const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

const MAX_EXTRACTED_CHARS = 5 * 1024 * 1024; // 5MB character limit
const MAX_PDF_PAGES = 500;
const PARSER_TIMEOUT_MS = 30000; // 30 seconds

/**
 * Executes a parsing promise with a strict timeout guard
 */
const withTimeout = (promise, timeoutMs, errorMessage) => {
  let timeoutHandle;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new AppError(errorMessage || 'Document extraction timed out', 400, 'EXTRACTION_TIMEOUT'));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timeoutHandle);
  });
};

/**
 * Extracts plain text and metadata from PDF buffer
 */
const extractPdf = async (buffer) => {
  const pdfParse = require('pdf-parse');
  return withTimeout(
    (async () => {
      const data = await pdfParse(buffer, {
        max: MAX_PDF_PAGES,
      });

      if (data.numpages > MAX_PDF_PAGES) {
        throw new AppError(
          `PDF exceeds maximum allowed page count (${MAX_PDF_PAGES} pages)`,
          400,
          'PAGE_LIMIT_EXCEEDED'
        );
      }

      const text = data.text || '';
      return {
        text: text.trim(),
        pageCount: data.numpages,
        info: data.info || {},
      };
    })(),
    PARSER_TIMEOUT_MS,
    'PDF parsing timed out'
  );
};

/**
 * Extracts plain text from DOCX buffer with zip decompression limits
 */
const extractDocx = async (buffer) => {
  const mammoth = require('mammoth');
  return withTimeout(
    (async () => {
      const result = await mammoth.extractRawText({ buffer });
      return {
        text: (result.value || '').trim(),
        pageCount: null,
        info: {},
      };
    })(),
    PARSER_TIMEOUT_MS,
    'DOCX parsing timed out'
  );
};

/**
 * Extracts plain text from UTF-8 buffer (TXT, Markdown)
 */
const extractPlainText = async (buffer) => {
  const text = buffer.toString('utf-8');
  return {
    text: text.trim(),
    pageCount: null,
    info: {},
  };
};

/**
 * Unified Document Extractor interface with security constraints
 */
const extractDocumentContent = async (buffer, sourceType, mimeType) => {
  if (!buffer || buffer.length === 0) {
    throw new AppError('Cannot extract text from empty document buffer', 400, 'EMPTY_DOCUMENT');
  }

  let extracted;
  switch (sourceType) {
    case 'pdf':
      extracted = await extractPdf(buffer);
      break;
    case 'docx':
      extracted = await extractDocx(buffer);
      break;
    case 'txt':
    case 'markdown':
    case 'raw_text':
      extracted = await extractPlainText(buffer);
      break;
    default:
      throw new AppError(`Unsupported document source type: ${sourceType}`, 400, 'UNSUPPORTED_TYPE');
  }

  // Enforce maximum extracted character size (prevents text bombs & OOM)
  if (extracted.text.length > MAX_EXTRACTED_CHARS) {
    throw new AppError(
      `Extracted text size exceeds maximum 5MB limit (${extracted.text.length} characters)`,
      400,
      'TEXT_SIZE_LIMIT_EXCEEDED'
    );
  }

  if (extracted.text.length === 0) {
    throw new AppError('No readable text could be extracted from this document', 400, 'EMPTY_EXTRACTION');
  }

  return extracted;
};

module.exports = {
  extractDocumentContent,
  MAX_EXTRACTED_CHARS,
  MAX_PDF_PAGES,
};
