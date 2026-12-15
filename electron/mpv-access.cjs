// Decides which media an mpv load may open: files the user picked, and http(s) URLs.
function isAllowedLoad(target, pickedLocalPaths) {
  if (typeof target !== 'string' || target.length === 0) return false;
  if (pickedLocalPaths.has(target)) return true;
  try {
    const url = new URL(target);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

module.exports = { isAllowedLoad };
