import { describe, expect, it } from 'vitest';
import { loadApp } from './loadApp.js';

const { app } = loadApp();
const PHOTO_SPECS = app('PHOTO_SPECS');
const DEFAULT_SPEC = app('DEFAULT_SPEC');

const allSpecs = Object.entries(PHOTO_SPECS).flatMap(([doc, byCountry]) =>
  Object.entries(byCountry).flatMap(([country, specs]) =>
    specs.map((s) => ({ doc, country, ...s }))));

describe('PHOTO_SPECS data', () => {
  it('has unique ids', () => {
    const ids = allSpecs.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(allSpecs.filter((s) => s.id !== 'custom').map((s) => [s.id, s]))(
    '%s has positive size, 300 DPI and dims that match w×h',
    (_id, s) => {
      expect(s.w).toBeGreaterThan(0);
      expect(s.h).toBeGreaterThan(0);
      expect(s.dpi).toBe(300);
      expect(s.dims).toBe(`${s.w}×${s.h}mm`);
      expect(s.note.length).toBeGreaterThan(0);
    });

  it('keeps known government sizes', () => {
    const byId = Object.fromEntries(allSpecs.map((s) => [s.id, s]));
    expect([byId.us_pp.w, byId.us_pp.h]).toEqual([51, 51]);
    expect([byId.uk_pp.w, byId.uk_pp.h]).toEqual([35, 45]);
    expect([byId.in_pp.w, byId.in_pp.h]).toEqual([51, 51]);
    expect([byId.ca_pp.w, byId.ca_pp.h]).toEqual([50, 70]);
  });

  it('has a usable default spec', () => {
    expect(DEFAULT_SPEC).toMatchObject({ w: 20, h: 20, dpi: 300 });
  });
});
