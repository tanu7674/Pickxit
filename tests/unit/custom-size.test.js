import { beforeEach, describe, expect, it } from 'vitest';
import { loadApp } from './loadApp.js';

let window, document, app;

beforeEach(() => {
  ({ window, document, app } = loadApp());
});

const parse = (raw) => app(`parseCustomSize(${JSON.stringify(raw)})`);

function enterCustom(w, h) {
  const doc = document.getElementById('docType');
  doc.value = 'custom';
  doc.dispatchEvent(new window.Event('change'));
  for (const [id, v] of [['customW', w], ['customH', h]]) {
    const el = document.getElementById(id);
    el.value = v;
    el.dispatchEvent(new window.Event('input'));
  }
}

describe('parseCustomSize units', () => {
  it.each([
    ['35', 35], ['35mm', 35], ['35 mm', 35], ['3.5cm', 35], ['2in', 50.8], ['2"', 50.8],
    [' 45MM ', 45], ['3,5cm', 35], ['50,8', 50.8],
  ])('reads %j as %d mm', (raw, mm) => {
    expect(parse(raw)).toEqual({ mm });
  });

  it('uses the 20 mm default when empty', () => {
    expect(parse('')).toEqual({ mm: 20 });
    expect(parse('   ')).toEqual({ mm: 20 });
  });

  it.each(['abc', '35px', '-5', '3,5,1', '1e2', ',5'])('rejects %j as not a size', (raw) => {
    expect(parse(raw).error).toContain('is not a size');
  });
});

describe('parseCustomSize bounds (10 to 100 mm, inclusive)', () => {
  it.each(['10', '1cm', '100', '10cm'])('accepts boundary %j', (raw) => {
    expect(parse(raw).error).toBeUndefined();
  });

  it.each(['9.9', '100.1', '0', '5in'])('rejects out-of-range %j', (raw) => {
    expect(parse(raw).error).toBe('Size must be between 10 and 100 mm.');
  });
});

describe('custom size form', () => {
  it('converts inch input into a millimetre spec', () => {
    enterCustom('2in', '2in');
    expect(app('selectedSpec')).toMatchObject({ w: 50.8, h: 50.8, dims: '50.8×50.8mm' });
  });

  it('shows an error, clears the spec and keeps Convert disabled for a bad size', () => {
    app("currentFile = new File(['x'], 'me.jpg', { type: 'image/jpeg' })");
    enterCustom('35', '150');
    const err = document.getElementById('customSizeError');
    expect(err.style.display).toBe('block');
    expect(err.textContent).toBe('Size must be between 10 and 100 mm.');
    expect(app('selectedSpec')).toBeNull();
    expect(document.getElementById('convertBtn').disabled).toBe(true);
  });

  it('clears the error once the size is fixed', () => {
    app("currentFile = new File(['x'], 'me.jpg', { type: 'image/jpeg' })");
    enterCustom('35', 'abc');
    expect(document.getElementById('customSizeError').style.display).toBe('block');
    const h = document.getElementById('customH');
    h.value = '45';
    h.dispatchEvent(new window.Event('input'));
    const err = document.getElementById('customSizeError');
    expect(err.style.display).toBe('none');
    expect(err.textContent).toBe('');
    expect(app('selectedSpec')).toMatchObject({ w: 35, h: 45 });
    expect(document.getElementById('convertBtn').disabled).toBe(false);
  });
});
