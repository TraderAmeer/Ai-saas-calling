const fs = require('fs').promises;
const path = require('path');
const logger = require('../../../utils/logger');

/**
 * Base Storage Service interface
 */
class BaseStorageService {
  async saveFile(buffer, storageKey, mimeType) {
    throw new Error('Not implemented');
  }

  async readFile(storageKey) {
    throw new Error('Not implemented');
  }

  async deleteFile(storageKey) {
    throw new Error('Not implemented');
  }

  async deleteFolder(folderPath) {
    throw new Error('Not implemented');
  }
}

/**
 * Local Disk Storage implementation (tenant-isolated path)
 */
class LocalStorageService extends BaseStorageService {
  constructor(baseDir) {
    super();
    this.baseDir = baseDir || path.resolve(process.cwd(), 'uploads');
  }

  getFilePath(storageKey) {
    // Sanitize storage key to prevent path traversal
    const safeKey = storageKey.replace(/\.\./g, '').replace(/^[/\\]+/, '');
    return path.join(this.baseDir, safeKey);
  }

  async saveFile(buffer, storageKey, mimeType) {
    const fullPath = this.getFilePath(storageKey);
    const dir = path.dirname(fullPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return storageKey;
  }

  async readFile(storageKey) {
    const fullPath = this.getFilePath(storageKey);
    return await fs.readFile(fullPath);
  }

  async deleteFile(storageKey) {
    try {
      const fullPath = this.getFilePath(storageKey);
      await fs.unlink(fullPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn(`Failed to delete stored file ${storageKey}: ${error.message}`);
      }
    }
  }

  async deleteFolder(folderKey) {
    try {
      const fullPath = this.getFilePath(folderKey);
      await fs.rm(fullPath, { recursive: true, force: true });
    } catch (error) {
      logger.warn(`Failed to delete folder ${folderKey}: ${error.message}`);
    }
  }
}

let storageInstance = null;

const getStorageService = () => {
  if (!storageInstance) {
    storageInstance = new LocalStorageService();
  }
  return storageInstance;
};

module.exports = {
  BaseStorageService,
  LocalStorageService,
  getStorageService,
};
