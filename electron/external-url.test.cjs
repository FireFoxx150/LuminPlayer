const { test, expect } = require('bun:test');
const { isAllowedExternalUrl } = require('./external-url.cjs');

test('allows http, https and mailto links', () => {
  expect(isAllowedExternalUrl('https://example.com/a?b=1')).toBe(true);
  expect(isAllowedExternalUrl('http://example.com')).toBe(true);
  expect(isAllowedExternalUrl('mailto:someone@example.com')).toBe(true);
});

test('rejects file, custom and script schemes', () => {
  expect(isAllowedExternalUrl('file:///etc/passwd')).toBe(false);
  expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
  expect(isAllowedExternalUrl('data:text/html,hi')).toBe(false);
  expect(isAllowedExternalUrl('ms-msdt:/id')).toBe(false);
  expect(isAllowedExternalUrl('smb://host/share')).toBe(false);
});

test('rejects strings that are not URLs', () => {
  expect(isAllowedExternalUrl('')).toBe(false);
  expect(isAllowedExternalUrl('not a url')).toBe(false);
});
