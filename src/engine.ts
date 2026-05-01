/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { all, create } from 'mathjs';

const math = create(all);

export interface Load {
  magnitude_kN: number;
  position_m: number;
}

export interface BeamInput {
  L: number;
  b: number;
  H: number;
  fc: number; // MPa
  fy: number; // MPa
  r: number;  // m
  Ks: number; // kN/m3
  qa: number; // kPa
  pointLoads: Load[];
  distributedLoad: number; // kN/m (includes self weight)
}

export interface NodeResult {
  x: number;
  y: number;      // m (deflection)
  q: number;      // kPa (soil pressure)
  M: number;      // kNm (Moment)
  V: number;      // kN (Shear)
}

export interface DesignResult {
  d: number;
  lambda: number;
  lambdaL: number;
  isFlexible: boolean;
  maxPosMoment: number;
  maxNegMoment: number;
  maxShear: number;
  asRequiredPos: number; // cm2
  asRequiredNeg: number; // cm2
  asMin: number;         // cm2
  phiVc: number;         // kN
  requiresStirrups: boolean;
  stirrupSpacing?: number; // m
  suggestSkinArmor: boolean;
  qMax: number;
  isSafe: boolean;
}

export function analyzeBeam(input: BeamInput, n: number = 100): { nodes: NodeResult[], design: DesignResult } {
  const { L, b, H, fc, fy, r, Ks, qa, pointLoads, distributedLoad } = input;

  // 1. Mechanical Properties
  const Ec = 4700 * Math.sqrt(fc) * 1000; // kPa (N/mm2 * 1000 = kN/m2)
  const I = (b * Math.pow(H, 3)) / 12;      // m4
  const EI = Ec * I;                        // kNm2

  const lambda = Math.pow((Ks * b) / (4 * EI), 0.25);
  const lambdaL = lambda * L;
  const isFlexible = lambdaL > 2.5;

  // 2. Discretization
  const dx = L / n;
  const numNodes = n + 1;
  const nodes: NodeResult[] = [];

  // Matrix Assembly: EI * y'''' + Ks * b * y = w(x)
  // Finite Difference: (y_{i-2} - 4y_{i-1} + 6y_i - 4y_{i+1} + y_{i+2}) / dx^4 + (Ks * b / EI) * y_i = w_i / EI
  // Multiply by EI * dx^4:
  // y_{i-2} - 4y_{i-1} + (6 + beta)y_i - 4y_{i+1} + y_{i+2} = (w_i * dx^4) / EI
  // where beta = (Ks * b * dx^4) / EI

  const beta = (Ks * b * Math.pow(dx, 4)) / EI;
  const A = math.zeros(numNodes, numNodes) as any;
  const B = math.zeros(numNodes) as any;

  // Build Load Vector (including distributed and point loads)
  // Point loads are converted to equivalent distributed load at the nearest node or spread?
  // Easier: sum w_i * dx. For point load P at x_p: load density is P/dx at the node index.
  const W = new Array(numNodes).fill(distributedLoad);
  pointLoads.forEach(p => {
    const idx = Math.round(p.position_m / dx);
    if (idx >= 0 && idx < numNodes) {
      W[idx] += p.magnitude_kN / dx;
    }
  });

  for (let i = 0; i < numNodes; i++) {
    const rhs = (W[i] * Math.pow(dx, 4)) / EI;
    B.set([i], rhs);

    // Boundary conditions for free ends: M=0, V=0
    // x=0 (i=0): y''=0, y'''=0
    // x=L (i=n): y''=0, y'''=0

    if (i === 0) {
      // y_{i-2} - 4y_{i-1} + (6+beta)y_i - 4y_{i+1} + y_{i+2}
      // y_{-1} = 2y_0 - y_1 (from y''=0)
      // y_{-2} = 4y_0 - 4y_1 + y_2 (from y'''=0)
      A.set([0, 0], (4 - 8 + 6 + beta)); // 2 + beta
      A.set([0, 1], (-4 + 4 - 4));      // -4
      A.set([0, 2], (1 + 1));            // 2
    } else if (i === 1) {
      // y_{-1} = 2y_0 - y_1
      A.set([1, 0], (1 - 4 * 2)); // 1 - 8 = -7 (wait, formula depends on y_{i-2} which is y_{-1})
      // y_{i-2} = y_{-1} = 2y_0 - y_1
      // (2y_0 - y_1) - 4y_0 + (6+beta)y_1 - 4y_2 + y_3
      A.set([1, 0], (2 - 4));      // -2
      A.set([1, 1], (-1 + 6 + beta)); // 5 + beta
      A.set([1, 2], -4);
      A.set([1, 3], 1);
    } else if (i === numNodes - 2) {
      // i = n-1. y_{i+2} = y_{n+1}
      // y_{n+1} = 2y_n - y_{n-1}
      A.set([i, i - 2], 1);
      A.set([i, i - 1], -4);
      A.set([i, i], (6 + beta - 1)); // 5 + beta
      A.set([i, i + 1], (-4 + 2));    // -2
    } else if (i === numNodes - 1) {
      // i = n. y_{n+1} = 2y_n - y_{n-1}, y_{n+2} = 4y_n - 4y_{n-1} + y_{n-2}
      // y_{n-2} - 4y_{n-1} + (6+beta)y_n - 4y_{n+1} + y_{n+2}
      // y_{n-2} - 4y_{n-1} + (6+beta)y_n - 4(2y_n - y_{n-1}) + (4y_n - 4y_{n-1} + y_{n-2})
      A.set([i, i - 2], (1 + 1));      // 2
      A.set([i, i - 1], (-4 + 4 - 4)); // -4
      A.set([i, i], (6 + beta - 8 + 4)); // 2 + beta
    } else {
      A.set([i, i - 2], 1);
      A.set([i, i - 1], -4);
      A.set([i, i], 6 + beta);
      A.set([i, i + 1], -4);
      A.set([i, i + 2], 1);
    }
  }

  // Solve system
  const Y = math.lusolve(A, B) as any;
  const yValues = (Y.toArray() as number[][]).map(row => row[0]);

  // Calculate results for each node
  for (let i = 0; i < numNodes; i++) {
    const x = i * dx;
    const y = yValues[i];
    const q = y * Ks;

    // Numerical derivatives for M and V
    // M = -EI * y''
    // V = -EI * y'''
    let M = 0;
    let V = 0;

    if (i > 0 && i < numNodes - 1) {
      M = -EI * (yValues[i + 1] - 2 * yValues[i] + yValues[i - 1]) / (dx * dx);
    }
    if (i > 1 && i < numNodes - 2) {
      V = -EI * (yValues[i + 2] - 2 * yValues[i + 1] + 2 * yValues[i - 1] - yValues[i - 2]) / (2 * Math.pow(dx, 3));
    }

    nodes.push({ x, y, q, M, V });
  }

  // 3. Structural Design
  const d = H - r - 0.012 - 0.010; // Canto útil roughly minus cover, stirrup, and half bar
  const maxPosMoment = Math.max(...nodes.map(n => n.M), 0);
  const maxNegMoment = Math.abs(Math.min(...nodes.map(n => n.M), 0));
  const maxShear = Math.max(...nodes.map(n => Math.abs(n.V)));
  const qMax = Math.max(...nodes.map(n => n.q));

  const phi = 0.9;
  const phiV = 0.75;
  
  const calculateAs = (Mu_kNm: number) => {
    if (Mu_kNm <= 0) return 0;
    const Mu = Mu_kNm; // Mu is kNm, fy is MPa(kN/mm2*1000 = kN/m2), b is m, d is m
    const fy_kpa = fy * 1000;
    const fc_kpa = fc * 1000;
    
    // Mu = phi * As * fy * (d - a/2)
    // a = (As * fy) / (0.85 * fc * b)
    // Mu = phi * As * fy * d - phi * As^2 * fy^2 / (1.7 * fc * b)
    // Solve Quadratic: A*As^2 + B*As + C = 0
    const A_coeff = - (phi * Math.pow(fy_kpa, 2)) / (1.7 * fc_kpa * b);
    const B_coeff = phi * fy_kpa * d;
    const C_coeff = -Mu;

    const discriminant = B_coeff * B_coeff - 4 * A_coeff * C_coeff;
    if (discriminant < 0) return 0; // Should not happen for reasonable sections

    const As = (-B_coeff + Math.sqrt(discriminant)) / (2 * A_coeff);
    return As * 10000; // convert m2 to cm2
  };

  const asReqPos = calculateAs(maxPosMoment);
  const asReqNeg = calculateAs(maxNegMoment);
  const asMin = 0.0018 * b * H * 10000; // cm2

  // Cortante del concreto (SI Units version of ACI)
  // Vc_kN = 0.17 * sqrt(fc_MPa) * b_m * d_m * 1000
  const Vc = 0.17 * Math.sqrt(fc) * b * d * 1000;
  const phiVc = phiV * Vc;

  const requiresStirrups = maxShear > phiVc;
  let stirrupSpacing;
  if (requiresStirrups) {
    // Vs = (Av * fy * d) / s
    // Av = 2 * area of 10mm bar = 2 * 0.785 = 1.57 cm2 = 0.000157 m2
    const Av = 0.000157;
    const Vs = (maxShear / phiV) - Vc;
    if (Vs > 0) {
      stirrupSpacing = (Av * fy * 1000 * d) / Vs;
      stirrupSpacing = Math.min(stirrupSpacing, d / 2, 0.6); // ACI limits
    }
  }

  const suggestSkinArmor = H > 0.60;
  const isSafe = qMax < qa;

  const design: DesignResult = {
    d,
    lambda,
    lambdaL,
    isFlexible,
    maxPosMoment,
    maxNegMoment,
    maxShear,
    asRequiredPos: Math.max(asReqPos, asMin),
    asRequiredNeg: Math.max(asReqNeg, asMin),
    asMin,
    phiVc,
    requiresStirrups,
    stirrupSpacing,
    suggestSkinArmor,
    qMax,
    isSafe
  };

  return { nodes, design };
}
