/**
 * Pure JavaScript Gradient Boosted Trees (binary logistic loss).
 * Zero external dependencies, deterministic, fast on CPU, no GPU required.
 */

function sigmoid(x) {
  if (x >= 20) return 1;
  if (x <= -20) return 0;
  return 1 / (1 + Math.exp(-x));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Fit a shallow regression tree (depth 1 or 2) to negative gradients (residuals).
 */
function buildTree(X, grad, hess, featureIndices, depth, maxDepth, minSamplesLeaf, regLambda) {
  const n = X.length;
  const sumG = grad.reduce((a, b) => a + b, 0);
  const sumH = hess.reduce((a, b) => a + b, 0);
  const leafValue = -sumG / (sumH + regLambda);

  if (depth >= maxDepth || n < minSamplesLeaf * 2) {
    return { isLeaf: true, value: leafValue };
  }

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeftIdx = null;
  let bestRightIdx = null;
  const baseScore = (sumG * sumG) / (sumH + regLambda);

  for (let fi = 0; fi < featureIndices.length; fi++) {
    const f = featureIndices[fi];
    // Collect unique candidate thresholds (up to 10 quantiles for speed)
    const vals = [];
    for (let i = 0; i < n; i++) vals.push(X[i][f]);
    vals.sort((a, b) => a - b);
    if (vals[0] === vals[n - 1]) continue;

    const thresholds = [];
    const step = Math.max(1, Math.floor(n / 10));
    for (let i = step; i < n; i += step) {
      const t = (vals[i - 1] + vals[i]) * 0.5;
      if (thresholds.length === 0 || t > thresholds[thresholds.length - 1]) {
        thresholds.push(t);
      }
    }

    for (let ti = 0; ti < thresholds.length; ti++) {
      const thr = thresholds[ti];
      let lg = 0;
      let lh = 0;
      let lc = 0;
      for (let i = 0; i < n; i++) {
        if (X[i][f] <= thr) {
          lg += grad[i];
          lh += hess[i];
          lc++;
        }
      }
      const rc = n - lc;
      if (lc < minSamplesLeaf || rc < minSamplesLeaf) continue;

      const rg = sumG - lg;
      const rh = sumH - lh;
      const gain =
        (lg * lg) / (lh + regLambda) +
        (rg * rg) / (rh + regLambda) -
        baseScore;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = thr;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-6) {
    return { isLeaf: true, value: leafValue };
  }

  bestLeftIdx = [];
  bestRightIdx = [];
  for (let i = 0; i < n; i++) {
    if (X[i][bestFeature] <= bestThreshold) bestLeftIdx.push(i);
    else bestRightIdx.push(i);
  }

  const sub = (arr, idxs) => idxs.map((i) => arr[i]);

  return {
    isLeaf: false,
    feature: bestFeature,
    threshold: bestThreshold,
    gain: bestGain,
    left: buildTree(
      sub(X, bestLeftIdx),
      sub(grad, bestLeftIdx),
      sub(hess, bestLeftIdx),
      featureIndices,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      regLambda
    ),
    right: buildTree(
      sub(X, bestRightIdx),
      sub(grad, bestRightIdx),
      sub(hess, bestRightIdx),
      featureIndices,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      regLambda
    ),
  };
}

function predictTree(node, x) {
  let curr = node;
  while (!curr.isLeaf) {
    curr = x[curr.feature] <= curr.threshold ? curr.left : curr.right;
  }
  return curr.value;
}

function treeContributions(node, x, contrib, basePred) {
  if (node.isLeaf) return;
  const goLeft = x[node.feature] <= node.threshold;
  const child = goLeft ? node.left : node.right;
  // Approximate leaf attribution using signed gain delta
  const childVal = predictTree(child, x);
  contrib[node.feature] += childVal - basePred;
  treeContributions(child, x, contrib, childVal);
}

class GradientBoostedClassifier {
  constructor(options = {}) {
    this.nEstimators = options.nEstimators ?? 35;
    this.learningRate = options.learningRate ?? 0.14;
    this.maxDepth = options.maxDepth ?? 2;
    this.minSamplesLeaf = options.minSamplesLeaf ?? 8;
    this.regLambda = options.regLambda ?? 4.0;
    this.featureNames = options.featureNames ?? [];
    this.baseLogOdds = 0;
    this.trees = [];
    this.featureImportance = [];
  }

  fit(X, y, featureNames = []) {
    if (featureNames.length > 0) this.featureNames = featureNames;
    const n = X.length;
    if (n === 0) return this;
    const m = X[0].length;
    const pos = y.reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
    const p0 = clamp(pos / n, 0.01, 0.99);
    this.baseLogOdds = Math.log(p0 / (1 - p0));
    this.trees = [];
    this.featureImportance = new Array(m).fill(0);

    const raw = new Array(n).fill(this.baseLogOdds);
    const featureIndices = Array.from({ length: m }, (_, i) => i);

    const accumulateGain = (node) => {
      if (!node || node.isLeaf) return;
      this.featureImportance[node.feature] += node.gain || 0;
      accumulateGain(node.left);
      accumulateGain(node.right);
    };

    for (let t = 0; t < this.nEstimators; t++) {
      const grad = new Array(n);
      const hess = new Array(n);
      for (let i = 0; i < n; i++) {
        const p = sigmoid(raw[i]);
        // Slight class weighting when failures are rare
        const w = y[i] === 1 ? clamp(1.0 + (n - pos) / Math.max(pos * 4, 1), 1, 4) : 1;
        grad[i] = w * (p - y[i]);
        hess[i] = w * Math.max(p * (1 - p), 1e-4);
      }

      const tree = buildTree(
        X,
        grad,
        hess,
        featureIndices,
        0,
        this.maxDepth,
        this.minSamplesLeaf,
        this.regLambda
      );
      this.trees.push(tree);
      accumulateGain(tree);

      for (let i = 0; i < n; i++) {
        raw[i] += this.learningRate * clamp(predictTree(tree, X[i]), -3, 3);
      }
    }

    const totalGain = this.featureImportance.reduce((a, b) => a + b, 0) || 1;
    this.featureImportance = this.featureImportance.map((g) => g / totalGain);
    return this;
  }

  predictProba(x) {
    let raw = this.baseLogOdds;
    for (let t = 0; t < this.trees.length; t++) {
      raw += this.learningRate * clamp(predictTree(this.trees[t], x), -3, 3);
    }
    return sigmoid(raw);
  }

  explain(x) {
    const m = x.length;
    const contrib = new Array(m).fill(0);
    for (let t = 0; t < this.trees.length; t++) {
      treeContributions(this.trees[t], x, contrib, 0);
    }
    return contrib.map((c) => c * this.learningRate);
  }

  getFeatureImportances() {
    return this.featureNames.map((name, i) => ({
      feature: name,
      importance: Number((this.featureImportance[i] ?? 0).toFixed(4)),
    })).sort((a, b) => b.importance - a.importance);
  }
}

module.exports = {
  GradientBoostedClassifier,
  sigmoid,
  clamp,
};
