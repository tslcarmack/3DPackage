import LZString from 'lz-string';
import { PackingPlan, PackingResult, Container, Placement, UnplacedItem, ContainerType, RotationRule } from '../types';

const PLANS_KEY = 'packing_plans';

// ── Local Storage ──

export function loadPlans(): PackingPlan[] {
  try {
    const raw = localStorage.getItem(PLANS_KEY);
    if (raw) return JSON.parse(raw) as PackingPlan[];
  } catch { /* ignore */ }
  return [];
}

export function savePlan(plan: PackingPlan): void {
  const plans = loadPlans();
  const idx = plans.findIndex(p => p.id === plan.id);
  if (idx >= 0) {
    plans[idx] = plan;
  } else {
    plans.unshift(plan);
  }
  localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
}

export function deletePlan(id: string): void {
  const plans = loadPlans().filter(p => p.id !== id);
  localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
}

// ── Share URL Encoding ──

interface ShareFormat {
  v: number;
  n: string;
  t: string;
  c: { n: string; l: number; w: number; h: number; tp: string };
  r: Array<{
    p: Array<{
      c: string; n: string; cl: string;
      x: number; y: number; z: number;
      l: number; w: number; h: number;
      s: number;
    }>;
    u: number;
    np: number;
    nu: number;
    up: Array<{ c: string; n: string; q: number }>;
  }>;
  ti: number;
  tp: number;
  tu: number;
  ou: number;
}

function roundCoord(v: number): number {
  return Math.round(v * 10) / 10;
}

export function planToShareData(plan: PackingPlan): string {
  const share: ShareFormat = {
    v: 1,
    n: plan.name,
    t: plan.createdAt,
    c: {
      n: plan.container.name,
      l: plan.container.innerLength,
      w: plan.container.innerWidth,
      h: plan.container.innerHeight,
      tp: plan.container.type,
    },
    r: plan.results.map(r => ({
      p: r.placements.map(p => ({
        c: p.product.code,
        n: p.product.name,
        cl: p.product.color,
        x: roundCoord(p.x),
        y: roundCoord(p.y),
        z: roundCoord(p.z),
        l: roundCoord(p.placedLength),
        w: roundCoord(p.placedWidth),
        h: roundCoord(p.placedHeight),
        s: p.sequence,
      })),
      u: Math.round(r.utilization * 10) / 10,
      np: r.totalPlaced,
      nu: r.totalUnplaced,
      up: r.unplacedItems.map(u => ({
        c: u.product.code,
        n: u.product.name,
        q: u.quantity,
      })),
    })),
    ti: plan.totalItems,
    tp: plan.totalPlaced,
    tu: plan.totalUnplaced,
    ou: Math.round(plan.overallUtilization * 10) / 10,
  };

  return LZString.compressToEncodedURIComponent(JSON.stringify(share));
}

export function shareDataToPlan(compressed: string): PackingPlan | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(compressed);
    if (!json) return null;
    const s: ShareFormat = JSON.parse(json);
    if (s.v !== 1) return null;

    const container: Container = {
      id: 'shared',
      name: s.c.n,
      type: s.c.tp as ContainerType,
      innerLength: s.c.l,
      innerWidth: s.c.w,
      innerHeight: s.c.h,
    };

    const mkProduct = (code: string, name: string, color: string) => ({
      id: `s-${code}`,
      code,
      name,
      length: 0,
      width: 0,
      height: 0,
      color,
      allowRotation: 'all' as RotationRule,
    });

    const results: PackingResult[] = s.r.map(r => ({
      container,
      placements: r.p.map(p => ({
        product: mkProduct(p.c, p.n, p.cl),
        x: p.x,
        y: p.y,
        z: p.z,
        placedLength: p.l,
        placedWidth: p.w,
        placedHeight: p.h,
        sequence: p.s,
      })),
      unplacedItems: r.up.map(u => ({
        product: mkProduct(u.c, u.n, '#999'),
        quantity: u.q,
      })),
      utilization: r.u,
      totalPlaced: r.np,
      totalUnplaced: r.nu,
    }));

    return {
      id: 'shared',
      name: s.n,
      createdAt: s.t,
      container,
      items: [],
      results,
      totalItems: s.ti,
      totalPlaced: s.tp,
      totalUnplaced: s.tu,
      totalContainers: results.length,
      overallUtilization: s.ou,
    };
  } catch {
    return null;
  }
}

export function generateShareURL(plan: PackingPlan): string {
  const data = planToShareData(plan);
  const base = window.location.href.split('#')[0];
  return `${base}#/share?d=${data}`;
}

export function isShareURLTooLong(plan: PackingPlan): boolean {
  const url = generateShareURL(plan);
  return url.length > 8000;
}
