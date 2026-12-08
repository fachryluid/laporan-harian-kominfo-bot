// Pembacaan parameter URL yang dipakai API data dan API admin.
const moment = require('moment');

class QueryError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function readParam(query, name) {
  const value = query[name];
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string') throw new QueryError(`Parameter "${name}" hanya boleh diisi sekali.`);
  return value;
}

function readDate(query, name, format) {
  const value = readParam(query, name);
  if (value === null) return null;
  const parsed = moment(value, format, true);
  if (!parsed.isValid()) throw new QueryError(`Format "${name}" tidak valid.`);
  return parsed;
}

function readInt(query, name, fallback, max) {
  const value = readParam(query, name);
  if (value === null) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw new QueryError(`"${name}" harus bilangan 1 s.d ${max}.`);
  }
  return number;
}

const readPaging = (query) => ({
  page: readInt(query, 'page', 1, 1000000),
  limit: readInt(query, 'limit', 100, 500),
});

function dateRange(Op, from, to) {
  return {
    ...(from && { [Op.gte]: from }),
    ...(to && { [Op.lte]: to }),
  };
}

module.exports = { QueryError, readParam, readDate, readInt, readPaging, dateRange };
