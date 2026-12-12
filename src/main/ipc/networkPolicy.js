'use strict';

const PUBLIC_GEO_IP_URL = 'https://ipwho.is/';
const EXTERNAL_ICON_REQUEST_OPTIONS = Object.freeze({
  maxContentLength: 1024 * 1024,
  maxRedirects: 0,
  responseType: 'text',
  timeout: 10000,
  validateStatus: (status) => status >= 200 && status < 300,
});

function getPublicGeoIpRequestOptions() {
  return {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  };
}

function parsePublicGeoIpResponse(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result) || result.success === false) {
    throw new Error('Public Geo IP response is invalid');
  }
  const { latitude, longitude } = result;
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  ) {
    throw new Error('Public Geo IP response is invalid');
  }
  return {
    latitude,
    longitude,
    timeZone: typeof result.timezone?.id === 'string' ? result.timezone.id : '',
  };
}

module.exports = {
  EXTERNAL_ICON_REQUEST_OPTIONS,
  PUBLIC_GEO_IP_URL,
  getPublicGeoIpRequestOptions,
  parsePublicGeoIpResponse,
};
