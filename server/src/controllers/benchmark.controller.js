const benchmarkService = require('../services/ai/benchmark.service');
const AppError = require('../utils/AppError');

const runBenchmark = async (req, res, next) => {
  try {
    const { modelAlias, concurrencyLevels } = req.body;
    const organizationId = req.auth?.organizationId || req.organization?._id;
    const userId = req.auth?.userId || req.user?._id;

    const report = await benchmarkService.executeBenchmark({
      organizationId,
      userId,
      modelAlias,
      concurrencyLevels,
    });

    return res.status(201).json({
      success: true,
      data: { report },
      message: `GPU Benchmark completed. Certified Capacity: ${report.certifiedCapacityCalls} calls.`,
    });
  } catch (err) {
    next(err);
  }
};

const getBenchmarkReports = async (req, res, next) => {
  try {
    const { modelAlias, limit } = req.query;
    const organizationId = req.auth?.organizationId || req.organization?._id;

    const reports = await benchmarkService.getBenchmarkReports({
      organizationId,
      modelAlias,
      limit,
    });

    return res.status(200).json({
      success: true,
      data: { reports },
    });
  } catch (err) {
    next(err);
  }
};

const getBenchmarkById = async (req, res, next) => {
  try {
    const organizationId = req.auth?.organizationId || req.organization?._id;

    const report = await benchmarkService.getBenchmarkById({
      organizationId,
      benchmarkId: req.params.benchmarkId,
    });

    return res.status(200).json({
      success: true,
      data: { report },
    });
  } catch (err) {
    next(err);
  }
};

const getCertifiedCapacity = async (req, res, next) => {
  try {
    const { modelAlias } = req.query;
    const organizationId = req.auth?.organizationId || req.organization?._id;

    const capacity = await benchmarkService.getCertifiedCapacity({
      organizationId,
      modelAlias,
    });

    return res.status(200).json({
      success: true,
      data: { capacity },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  runBenchmark,
  getBenchmarkReports,
  getBenchmarkById,
  getCertifiedCapacity,
};
