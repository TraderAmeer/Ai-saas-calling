/**
 * Normalizes backend error responses into a consistent frontend error object
 * Backend structure: { success: false, error: { code, message, details } }
 */
export const normalizeError = (error) => {
  if (error?.response?.data?.error) {
    const { code, message, details } = error.response.data.error;
    return {
      code: code || 'UNKNOWN_ERROR',
      message: message || 'An unexpected error occurred.',
      details: details || [],
      status: error.response.status,
    };
  }

  if (error?.response?.data?.message) {
    return {
      code: 'SERVER_ERROR',
      message: error.response.data.message,
      details: [],
      status: error.response.status,
    };
  }

  if (error?.message) {
    if (error.message === 'Network Error') {
      return {
        code: 'NETWORK_ERROR',
        message: 'Unable to connect to server. Please check your internet connection.',
        details: [],
        status: 0,
      };
    }
    return {
      code: 'CLIENT_ERROR',
      message: error.message,
      details: [],
      status: 0,
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'An unexpected error occurred. Please try again.',
    details: [],
    status: 500,
  };
};

/**
 * Extracts a concise error message for toasts or alerts
 */
export const getErrorMessage = (error) => {
  const normalized = normalizeError(error);
  if (normalized.details && normalized.details.length > 0) {
    const firstDetail = normalized.details[0];
    if (firstDetail.message) return firstDetail.message;
  }
  return normalized.message;
};
