import { describe, it, expect } from 'vitest';
import {
  isValidUrl,
  escapeHtml,
  sanitizeText,
  validateContentType,
  looksLikeMarkup,
  metadataPlainText,
} from './security';

describe('security utils', () => {
  describe('isValidUrl', () => {
    it('should accept valid http URLs', () => {
      expect(isValidUrl('http://example.com')).toBe(true);
      expect(isValidUrl('http://example.com/path')).toBe(true);
      expect(isValidUrl('http://example.com:8080/path?query=1')).toBe(true);
    });

    it('should accept valid https URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true);
      expect(isValidUrl('https://example.com/path/to/resource')).toBe(true);
      expect(isValidUrl('https://sub.example.com:443/path')).toBe(true);
    });

    it('should reject javascript: protocol', () => {
      expect(isValidUrl('javascript:alert(1)')).toBe(false);
    });

    it('should reject data: protocol', () => {
      expect(isValidUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    });

    it('should reject file: protocol', () => {
      expect(isValidUrl('file:///etc/passwd')).toBe(false);
    });

    it('should reject ftp: protocol', () => {
      expect(isValidUrl('ftp://example.com')).toBe(false);
    });

    it('should reject invalid URLs', () => {
      expect(isValidUrl('not a url')).toBe(false);
      expect(isValidUrl('')).toBe(false);
      expect(isValidUrl('://missing-protocol.com')).toBe(false);
    });
  });

  describe('escapeHtml', () => {
    it('should escape ampersand', () => {
      expect(escapeHtml('foo & bar')).toBe('foo &amp; bar');
    });

    it('should escape less than', () => {
      expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
    });

    it('should escape greater than', () => {
      expect(escapeHtml('a > b')).toBe('a &gt; b');
    });

    it('should escape double quotes', () => {
      expect(escapeHtml('say "hello"')).toBe('say &quot;hello&quot;');
    });

    it('should escape single quotes', () => {
      expect(escapeHtml("it's")).toBe('it&#x27;s');
    });

    it('should escape forward slashes', () => {
      expect(escapeHtml('path/to/file')).toBe('path&#x2F;to&#x2F;file');
    });

    it('should escape multiple characters', () => {
      expect(escapeHtml('<div class="test">&</div>')).toBe(
        '&lt;div class=&quot;test&quot;&gt;&amp;&lt;&#x2F;div&gt;'
      );
    });

    it('should handle empty string', () => {
      expect(escapeHtml('')).toBe('');
    });

    it('should handle strings without special characters', () => {
      expect(escapeHtml('hello world')).toBe('hello world');
    });
  });

  describe('sanitizeText', () => {
    it('should strip HTML tags', () => {
      expect(sanitizeText('<p>Hello</p>')).toBe('Hello');
    });

    it('should strip script tags', () => {
      expect(sanitizeText('<script>alert(1)</script>')).toBe('alert(1)');
    });

    it('should strip nested tags', () => {
      expect(sanitizeText('<div><span>text</span></div>')).toBe('text');
    });

    it('should escape remaining special characters', () => {
      expect(sanitizeText('<p>A & B</p>')).toBe('A &amp; B');
    });

    it('should handle self-closing tags', () => {
      expect(sanitizeText('line1<br/>line2')).toBe('line1line2');
    });

    it('should strip tags reassembled by a previous pass', () => {
      for (const input of ['<<b>script>alert(1)<</b>/script>', '<scr<b>ipt>x', '<<<a>>>b']) {
        const out = sanitizeText(input);
        expect(out).not.toMatch(/[<>]/);
      }
    });

    it('should run in linear time on long runs of "<"', () => {
      const start = Date.now();
      expect(sanitizeText('<'.repeat(200_000))).toBe('&lt;'.repeat(200_000));
      expect(sanitizeText('<'.repeat(100_000) + '>x')).toBe('x');
      expect(Date.now() - start).toBeLessThan(500);
    });

    it('should handle malformed tags', () => {
      expect(sanitizeText('<div<nested>')).toBe('');
    });
  });

  describe('validateContentType', () => {
    const allowedTypes = ['text/csv', 'text/plain', 'application/json'] as const;

    it('should accept exact matches', () => {
      expect(validateContentType('text/csv', allowedTypes)).toBe(true);
      expect(validateContentType('text/plain', allowedTypes)).toBe(true);
      expect(validateContentType('application/json', allowedTypes)).toBe(true);
    });

    it('should handle charset parameter', () => {
      expect(validateContentType('text/csv; charset=utf-8', allowedTypes)).toBe(true);
      expect(validateContentType('application/json; charset=UTF-8', allowedTypes)).toBe(true);
    });

    it('should be case insensitive', () => {
      expect(validateContentType('TEXT/CSV', allowedTypes)).toBe(true);
      expect(validateContentType('Text/Plain', allowedTypes)).toBe(true);
    });

    it('should reject non-allowed types', () => {
      expect(validateContentType('text/html', allowedTypes)).toBe(false);
      expect(validateContentType('application/xml', allowedTypes)).toBe(false);
    });

    it('should reject null content type', () => {
      expect(validateContentType(null, allowedTypes)).toBe(false);
    });

    it('should handle wildcard types', () => {
      const wildcardTypes = ['text/*', 'application/json'] as const;
      expect(validateContentType('text/csv', wildcardTypes)).toBe(true);
      expect(validateContentType('text/plain', wildcardTypes)).toBe(true);
      expect(validateContentType('application/json', wildcardTypes)).toBe(true);
      expect(validateContentType('application/xml', wildcardTypes)).toBe(false);
    });
  });

  describe('looksLikeMarkup / metadataPlainText', () => {
    it.each([
      'See <a href="x">report</a>',
      '<b>x</b>',
      'line<br/>break',
      'a <br> b',
      '</b>',
      'x <!-- note --> y',
    ])('detects markup in %s', (v) => {
      expect(looksLikeMarkup(v)).toBe(true);
    });

    it.each([
      'Pb<Sn in the upper layer',
      'Pb<Sn, Cu>Zn',
      'in group <G1,G2>',
      'a < b and c > d',
      '3<4',
      'x <',
      '<3 love',
      'open comment <!-- never closed',
      '',
    ])('keeps %j as text', (v) => {
      expect(looksLikeMarkup(v)).toBe(false);
      expect(metadataPlainText(v)).toBe(v);
    });

    it('strips real markup in the plain text', () => {
      expect(metadataPlainText('See <a href="x">report</a> &amp; more')).toBe('See report & more');
    });

    it('stays linear on hostile input', () => {
      const t0 = Date.now();
      for (const v of ['<a'.repeat(100_000), '<a ' + 'x'.repeat(200_000), '<!--'.repeat(50_000), '</'.repeat(100_000)]) {
        expect(looksLikeMarkup(v)).toBe(false);
      }
      expect(Date.now() - t0).toBeLessThan(1000);
    });
  });
});
