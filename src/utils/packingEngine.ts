/**
 * EB-AFIT 3D Bin Packing Algorithm
 *
 * Ported from https://github.com/davidmchapman/3DContainerPacking
 * Original algorithm by Erhan Baltacioglu (U.S. Air Force Institute of Technology, 2001).
 *
 * Adapted to support per-item rotation constraints (all / horizontal-only / no-rotation).
 */

import { Product, Container, PackingItem, PackingResult, PackingPlan, Placement, UnplacedItem, RotationRule } from '../types';

// ── Internal types ──

interface ScrapPad {
  cumX: number;
  cumZ: number;
  pre: ScrapPad | null;
  post: ScrapPad | null;
}

interface Layer {
  layerDim: number;
  layerEval: number;
}

interface PackItem {
  index: number;
  dim1: number; // product length
  dim2: number; // product width
  dim3: number; // product height
  coordX: number;
  coordY: number;
  coordZ: number;
  packDimX: number;
  packDimY: number;
  packDimZ: number;
  isPacked: boolean;
  volume: number;
  productRef: Product;
  allowRotation: RotationRule;
}

function dedup3(arr: [number, number, number][]): [number, number, number][] {
  const seen = new Set<string>();
  return arr.filter(([a, b, c]) => {
    const key = `${a},${b},${c}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function makeDummy(): PackItem {
  return {
    index: 0, dim1: 0, dim2: 0, dim3: 0,
    coordX: 0, coordY: 0, coordZ: 0,
    packDimX: 0, packDimY: 0, packDimZ: 0,
    isPacked: false, volume: 0,
    productRef: null as unknown as Product,
    allowRotation: 'all',
  };
}

// ── EB-AFIT Algorithm ──

/**
 * Axis mapping: for each container orientation variant, which internal packing
 * axis (0=X, 1=Y, 2=Z) corresponds to the container's physical Length/Width/Height.
 *
 * Variant 1: px=L, py=H, pz=W  → L→X(0), H→Y(1), W→Z(2)
 * Variant 2: px=W, py=H, pz=L  → L→Z(2), H→Y(1), W→X(0)
 * Variant 3: px=W, py=L, pz=H  → L→Y(1), H→Z(2), W→X(0)
 * Variant 4: px=H, py=L, pz=W  → L→Y(1), H→X(0), W→Z(2)
 * Variant 5: px=L, py=W, pz=H  → L→X(0), H→Z(2), W→Y(1)
 * Variant 6: px=H, py=W, pz=L  → L→Z(2), H→X(0), W→Y(1)
 */
const AXIS_MAP: Record<number, { lengthAxis: number; heightAxis: number; widthAxis: number }> = {
  1: { lengthAxis: 0, heightAxis: 1, widthAxis: 2 },
  2: { lengthAxis: 2, heightAxis: 1, widthAxis: 0 },
  3: { lengthAxis: 1, heightAxis: 2, widthAxis: 0 },
  4: { lengthAxis: 1, heightAxis: 0, widthAxis: 2 },
  5: { lengthAxis: 0, heightAxis: 2, widthAxis: 1 },
  6: { lengthAxis: 2, heightAxis: 0, widthAxis: 1 },
};

class EbAfit {
  private itemsToPack: PackItem[] = [];
  private itemsPackedInOrder: PackItem[] = [];
  private layers: Layer[] = [];

  private scrapfirst!: ScrapPad;
  private smallestZ!: ScrapPad;

  private evened = false;
  private hundredPercentPacked = false;
  private layerDone = false;
  private packing = false;
  private packingBest = false;
  private quit = false;

  private bboxi = 0;
  private bestIteration = 0;
  private bestVariant = 0;
  private boxi = 0;
  private cboxi = 0;
  private layerListLen = 0;
  private packedItemCount = 0;
  private x = 0;

  private bbfx = 0; private bbfy = 0; private bbfz = 0;
  private bboxx = 0; private bboxy = 0; private bboxz = 0;
  private bfx = 0; private bfy = 0; private bfz = 0;
  private boxx = 0; private boxy = 0; private boxz = 0;
  private cboxx = 0; private cboxy = 0; private cboxz = 0;
  private layerinlayer = 0;
  private layerThickness = 0;
  private lilz = 0;
  private packedVolume = 0;
  private packedy = 0;
  private prelayer = 0;
  private prepackedy = 0;
  private preremainpy = 0;
  private px = 0; private py = 0; private pz = 0;
  private remainpy = 0;
  private remainpz = 0;
  private itemsToPackCount = 0;
  private totalItemVolume = 0;
  private totalContainerVolume = 0;

  // Current variant's axis mapping for rotation constraints
  private lengthAxis = 0;
  private heightAxis = 1;
  private widthAxis = 2;

  run(
    containerLength: number,
    containerWidth: number,
    containerHeight: number,
    items: PackItem[]
  ): { packed: PackItem[]; unpacked: PackItem[] } {
    this.initialize(containerLength, containerWidth, containerHeight, items);
    this.executeIterations(containerLength, containerWidth, containerHeight);

    if (this.bestVariant > 0) {
      this.report(containerLength, containerWidth, containerHeight);
    }

    const packed: PackItem[] = [];
    const unpacked: PackItem[] = [];

    for (let i = 1; i <= this.itemsToPackCount; i++) {
      if (!this.itemsToPack[i].isPacked) {
        unpacked.push(this.itemsToPack[i]);
      }
    }

    for (const item of this.itemsPackedInOrder) {
      packed.push(item);
    }

    return { packed, unpacked };
  }

  private initialize(
    containerLength: number,
    containerWidth: number,
    containerHeight: number,
    items: PackItem[]
  ): void {
    this.itemsToPack = [];
    this.itemsPackedInOrder = [];
    this.layers = [];
    this.itemsToPackCount = 0;

    this.itemsToPack.push(makeDummy()); // 1-based indexing sentinel

    for (const item of items) {
      this.itemsToPack.push({
        ...item,
        isPacked: false,
        coordX: 0, coordY: 0, coordZ: 0,
        packDimX: 0, packDimY: 0, packDimZ: 0,
      });
      this.itemsToPackCount++;
    }

    this.itemsToPack.push(makeDummy()); // trailing sentinel

    this.totalContainerVolume = containerLength * containerWidth * containerHeight;
    this.totalItemVolume = 0;
    for (let i = 1; i <= this.itemsToPackCount; i++) {
      this.totalItemVolume += this.itemsToPack[i].volume;
    }

    this.scrapfirst = { cumX: 0, cumZ: 0, pre: null, post: null };
    this.packingBest = false;
    this.hundredPercentPacked = false;
    this.quit = false;
  }

  private setVariantAxes(variant: number): void {
    const m = AXIS_MAP[variant] ?? AXIS_MAP[1];
    this.lengthAxis = m.lengthAxis;
    this.heightAxis = m.heightAxis;
    this.widthAxis = m.widthAxis;
  }

  /**
   * Returns valid orientations as [packX, packY, packZ] tuples for the current variant.
   * Respects per-item rotation constraints relative to the container's physical axes.
   */
  private getOrientations(item: PackItem): [number, number, number][] {
    const { dim1: L, dim2: W, dim3: H, allowRotation } = item;

    if (allowRotation === 'no-rotation') {
      // L must align with container Length axis, W with Width axis, H with Height axis
      const o: [number, number, number] = [0, 0, 0];
      o[this.lengthAxis] = L;
      o[this.widthAxis] = W;
      o[this.heightAxis] = H;
      return [o];
    }

    if (allowRotation === 'horizontal-only') {
      // H must align with container Height axis; L and W can swap between the other two axes
      const others = [0, 1, 2].filter(a => a !== this.heightAxis);
      const r1: [number, number, number] = [0, 0, 0];
      r1[this.heightAxis] = H;
      r1[others[0]] = L;
      r1[others[1]] = W;
      const r2: [number, number, number] = [0, 0, 0];
      r2[this.heightAxis] = H;
      r2[others[0]] = W;
      r2[others[1]] = L;
      return dedup3([r1, r2]);
    }

    // 'all': all 6 orientations
    return dedup3([
      [L, W, H], [L, H, W],
      [W, L, H], [W, H, L],
      [H, L, W], [H, W, L],
    ]);
  }

  private analyzeBox(
    hmx: number, hy: number, hmy: number, hz: number, hmz: number,
    dim1: number, dim2: number, dim3: number
  ): void {
    if (dim1 <= hmx && dim2 <= hmy && dim3 <= hmz) {
      if (dim2 <= hy) {
        if (hy - dim2 < this.bfy) {
          this.boxx = dim1; this.boxy = dim2; this.boxz = dim3;
          this.bfx = hmx - dim1; this.bfy = hy - dim2; this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        } else if (hy - dim2 === this.bfy && hmx - dim1 < this.bfx) {
          this.boxx = dim1; this.boxy = dim2; this.boxz = dim3;
          this.bfx = hmx - dim1; this.bfy = hy - dim2; this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        } else if (hy - dim2 === this.bfy && hmx - dim1 === this.bfx && Math.abs(hz - dim3) < this.bfz) {
          this.boxx = dim1; this.boxy = dim2; this.boxz = dim3;
          this.bfx = hmx - dim1; this.bfy = hy - dim2; this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        }
      } else {
        if (dim2 - hy < this.bbfy) {
          this.bboxx = dim1; this.bboxy = dim2; this.bboxz = dim3;
          this.bbfx = hmx - dim1; this.bbfy = dim2 - hy; this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        } else if (dim2 - hy === this.bbfy && hmx - dim1 < this.bbfx) {
          this.bboxx = dim1; this.bboxy = dim2; this.bboxz = dim3;
          this.bbfx = hmx - dim1; this.bbfy = dim2 - hy; this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        } else if (dim2 - hy === this.bbfy && hmx - dim1 === this.bbfx && Math.abs(hz - dim3) < this.bbfz) {
          this.bboxx = dim1; this.bboxy = dim2; this.bboxz = dim3;
          this.bbfx = hmx - dim1; this.bbfy = dim2 - hy; this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        }
      }
    }
  }

  private checkFound(): void {
    this.evened = false;

    if (this.boxi !== 0) {
      this.cboxi = this.boxi;
      this.cboxx = this.boxx;
      this.cboxy = this.boxy;
      this.cboxz = this.boxz;
    } else {
      if (this.bboxi > 0 && (this.layerinlayer !== 0 || (this.smallestZ.pre === null && this.smallestZ.post === null))) {
        if (this.layerinlayer === 0) {
          this.prelayer = this.layerThickness;
          this.lilz = this.smallestZ.cumZ;
        }
        this.cboxi = this.bboxi;
        this.cboxx = this.bboxx;
        this.cboxy = this.bboxy;
        this.cboxz = this.bboxz;
        this.layerinlayer += this.bboxy - this.layerThickness;
        this.layerThickness = this.bboxy;
      } else {
        if (this.smallestZ.pre === null && this.smallestZ.post === null) {
          this.layerDone = true;
        } else {
          this.evened = true;

          if (this.smallestZ.pre === null) {
            this.smallestZ.cumX = this.smallestZ.post!.cumX;
            this.smallestZ.cumZ = this.smallestZ.post!.cumZ;
            this.smallestZ.post = this.smallestZ.post!.post;
            if (this.smallestZ.post !== null) {
              this.smallestZ.post.pre = this.smallestZ;
            }
          } else if (this.smallestZ.post === null) {
            this.smallestZ.pre.post = null;
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
          } else {
            if (this.smallestZ.pre.cumZ === this.smallestZ.post.cumZ) {
              this.smallestZ.pre.post = this.smallestZ.post.post;
              if (this.smallestZ.post.post !== null) {
                this.smallestZ.post.post.pre = this.smallestZ.pre;
              }
              this.smallestZ.pre.cumX = this.smallestZ.post.cumX;
            } else {
              this.smallestZ.pre.post = this.smallestZ.post;
              this.smallestZ.post.pre = this.smallestZ.pre;
              if (this.smallestZ.pre.cumZ < this.smallestZ.post.cumZ) {
                this.smallestZ.pre.cumX = this.smallestZ.cumX;
              }
            }
          }
        }
      }
    }
  }

  private executeIterations(cLength: number, cWidth: number, cHeight: number): void {
    let bestVolume = 0;

    for (let variant = 1; variant <= 6 && !this.quit; variant++) {
      switch (variant) {
        case 1: this.px = cLength; this.py = cHeight; this.pz = cWidth;  break;
        case 2: this.px = cWidth;  this.py = cHeight; this.pz = cLength; break;
        case 3: this.px = cWidth;  this.py = cLength; this.pz = cHeight; break;
        case 4: this.px = cHeight; this.py = cLength; this.pz = cWidth;  break;
        case 5: this.px = cLength; this.py = cWidth;  this.pz = cHeight; break;
        case 6: this.px = cHeight; this.py = cWidth;  this.pz = cLength; break;
      }
      this.setVariantAxes(variant);

      this.layers.push({ layerEval: -1, layerDim: 0 });
      this.listCandidateLayers();
      this.layers.sort((a, b) => a.layerEval - b.layerEval);

      for (let layersIndex = 1; layersIndex <= this.layerListLen && !this.quit; layersIndex++) {
        this.packedVolume = 0;
        this.packedy = 0;
        this.packing = true;
        this.layerThickness = this.layers[layersIndex].layerDim;
        const itelayer = layersIndex;
        this.remainpy = this.py;
        this.remainpz = this.pz;
        this.packedItemCount = 0;

        for (let i = 1; i <= this.itemsToPackCount; i++) {
          this.itemsToPack[i].isPacked = false;
        }

        do {
          this.layerinlayer = 0;
          this.layerDone = false;
          this.packLayer();
          this.packedy += this.layerThickness;
          this.remainpy = this.py - this.packedy;

          if (this.layerinlayer !== 0 && !this.quit) {
            this.prepackedy = this.packedy;
            this.preremainpy = this.remainpy;
            this.remainpy = this.layerThickness - this.prelayer;
            this.packedy = this.packedy - this.layerThickness + this.prelayer;
            this.remainpz = this.lilz;
            this.layerThickness = this.layerinlayer;
            this.layerDone = false;
            this.packLayer();
            this.packedy = this.prepackedy;
            this.remainpy = this.preremainpy;
            this.remainpz = this.pz;
          }

          this.findLayer(this.remainpy);
        } while (this.packing && !this.quit);

        if (this.packedVolume > bestVolume && !this.quit) {
          bestVolume = this.packedVolume;
          this.bestVariant = variant;
          this.bestIteration = itelayer;
        }

        if (this.hundredPercentPacked) break;
      }

      if (this.hundredPercentPacked) break;
      if (cLength === cHeight && cHeight === cWidth) variant = 6;
      this.layers = [];
    }
  }

  private findBox(hmx: number, hy: number, hmy: number, hz: number, hmz: number): void {
    this.bfx = 32767; this.bfy = 32767; this.bfz = 32767;
    this.bbfx = 32767; this.bbfy = 32767; this.bbfz = 32767;
    this.boxi = 0;
    this.bboxi = 0;

    for (let y = 1; y <= this.itemsToPackCount; y++) {
      if (this.itemsToPack[y].isPacked) continue;
      this.x = y;

      const orientations = this.getOrientations(this.itemsToPack[y]);
      for (const [d1, d2, d3] of orientations) {
        this.analyzeBox(hmx, hy, hmy, hz, hmz, d1, d2, d3);
      }
    }
  }

  private findLayer(thickness: number): void {
    let exdim = 0;
    let dimen2 = 0;
    let dimen3 = 0;
    let layereval: number;
    this.layerThickness = 0;
    let bestEval = 1e9;

    for (let xi = 1; xi <= this.itemsToPackCount; xi++) {
      if (this.itemsToPack[xi].isPacked) continue;

      const orientations = this.getOrientations(this.itemsToPack[xi]);

      for (const [d1, d2, d3] of orientations) {
        exdim = d2;
        dimen2 = d1;
        dimen3 = d3;

        if (exdim > thickness) continue;
        if (!((dimen2 <= this.px && dimen3 <= this.pz) || (dimen3 <= this.px && dimen2 <= this.pz))) continue;

        layereval = 0;
        for (let z = 1; z <= this.itemsToPackCount; z++) {
          if (xi === z || this.itemsToPack[z].isPacked) continue;
          let dimdif = Math.abs(exdim - this.itemsToPack[z].dim1);
          if (Math.abs(exdim - this.itemsToPack[z].dim2) < dimdif) dimdif = Math.abs(exdim - this.itemsToPack[z].dim2);
          if (Math.abs(exdim - this.itemsToPack[z].dim3) < dimdif) dimdif = Math.abs(exdim - this.itemsToPack[z].dim3);
          layereval += dimdif;
        }

        if (layereval < bestEval) {
          bestEval = layereval;
          this.layerThickness = exdim;
        }
      }
    }

    if (this.layerThickness === 0 || this.layerThickness > this.remainpy) this.packing = false;
  }

  private findSmallestZ(): void {
    let scrapmemb: ScrapPad | null = this.scrapfirst;
    this.smallestZ = scrapmemb;

    while (scrapmemb!.post !== null) {
      if (scrapmemb!.post.cumZ < this.smallestZ.cumZ) {
        this.smallestZ = scrapmemb!.post;
      }
      scrapmemb = scrapmemb!.post;
    }
  }

  private listCandidateLayers(): void {
    let exdim = 0;
    let dimen2 = 0;
    let dimen3 = 0;
    this.layerListLen = 0;

    for (let xi = 1; xi <= this.itemsToPackCount; xi++) {
      const orientations = this.getOrientations(this.itemsToPack[xi]);

      for (const [d1, d2, d3] of orientations) {
        exdim = d2;
        dimen2 = d1;
        dimen3 = d3;

        if (exdim > this.py) continue;
        if (!((dimen2 <= this.px && dimen3 <= this.pz) || (dimen3 <= this.px && dimen2 <= this.pz))) continue;

        let same = false;
        for (let k = 1; k <= this.layerListLen; k++) {
          if (exdim === this.layers[k].layerDim) { same = true; break; }
        }
        if (same) continue;

        let layereval = 0;
        for (let z = 1; z <= this.itemsToPackCount; z++) {
          if (xi === z) continue;
          let dimdif = Math.abs(exdim - this.itemsToPack[z].dim1);
          if (Math.abs(exdim - this.itemsToPack[z].dim2) < dimdif) dimdif = Math.abs(exdim - this.itemsToPack[z].dim2);
          if (Math.abs(exdim - this.itemsToPack[z].dim3) < dimdif) dimdif = Math.abs(exdim - this.itemsToPack[z].dim3);
          layereval += dimdif;
        }

        this.layerListLen++;
        this.layers.push({ layerEval: layereval, layerDim: exdim });
      }
    }
  }

  /**
   * Transforms internal packing coordinates back to the container's original
   * Length(X) / Height(Y) / Width(Z) coordinate frame based on bestVariant.
   */
  private outputBoxList(): void {
    let coordX = 0, coordY = 0, coordZ = 0;
    let dimX = 0, dimY = 0, dimZ = 0;

    const item = this.itemsToPack[this.cboxi];

    switch (this.bestVariant) {
      case 1: coordX = item.coordX; coordY = item.coordY; coordZ = item.coordZ; dimX = item.packDimX; dimY = item.packDimY; dimZ = item.packDimZ; break;
      case 2: coordX = item.coordZ; coordY = item.coordY; coordZ = item.coordX; dimX = item.packDimZ; dimY = item.packDimY; dimZ = item.packDimX; break;
      case 3: coordX = item.coordY; coordY = item.coordZ; coordZ = item.coordX; dimX = item.packDimY; dimY = item.packDimZ; dimZ = item.packDimX; break;
      case 4: coordX = item.coordY; coordY = item.coordX; coordZ = item.coordZ; dimX = item.packDimY; dimY = item.packDimX; dimZ = item.packDimZ; break;
      case 5: coordX = item.coordX; coordY = item.coordZ; coordZ = item.coordY; dimX = item.packDimX; dimY = item.packDimZ; dimZ = item.packDimY; break;
      case 6: coordX = item.coordZ; coordY = item.coordX; coordZ = item.coordY; dimX = item.packDimZ; dimY = item.packDimX; dimZ = item.packDimY; break;
    }

    item.coordX = coordX; item.coordY = coordY; item.coordZ = coordZ;
    item.packDimX = dimX; item.packDimY = dimY; item.packDimZ = dimZ;

    this.itemsPackedInOrder.push(item);
  }

  private packLayer(): void {
    if (this.layerThickness === 0) {
      this.packing = false;
      return;
    }

    this.scrapfirst.cumX = this.px;
    this.scrapfirst.cumZ = 0;

    for (; !this.quit;) {
      this.findSmallestZ();

      if (this.smallestZ.pre === null && this.smallestZ.post === null) {
        // SITUATION-1: NO BOXES ON EITHER SIDE
        const lenx = this.smallestZ.cumX;
        const lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lpz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordX = 0;
        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;

        if (this.cboxx === this.smallestZ.cumX) {
          this.smallestZ.cumZ += this.cboxz;
        } else {
          this.smallestZ.post = {
            cumX: this.smallestZ.cumX, cumZ: this.smallestZ.cumZ,
            pre: this.smallestZ, post: null,
          };
          this.smallestZ.cumX = this.cboxx;
          this.smallestZ.cumZ += this.cboxz;
        }
      } else if (this.smallestZ.pre === null) {
        // SITUATION-2: NO BOXES ON THE LEFT
        const lenx = this.smallestZ.cumX;
        const lenz = this.smallestZ.post!.cumZ - this.smallestZ.cumZ;
        const lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;

        if (this.cboxx === this.smallestZ.cumX) {
          this.itemsToPack[this.cboxi].coordX = 0;
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.post!.cumZ) {
            this.smallestZ.cumZ = this.smallestZ.post!.cumZ;
            this.smallestZ.cumX = this.smallestZ.post!.cumX;
            this.smallestZ.post = this.smallestZ.post!.post;
            if (this.smallestZ.post !== null) {
              this.smallestZ.post.pre = this.smallestZ;
            }
          } else {
            this.smallestZ.cumZ += this.cboxz;
          }
        } else {
          this.itemsToPack[this.cboxi].coordX = this.smallestZ.cumX - this.cboxx;
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.post!.cumZ) {
            this.smallestZ.cumX -= this.cboxx;
          } else {
            const newPad: ScrapPad = {
              cumX: this.smallestZ.cumX,
              cumZ: this.smallestZ.cumZ + this.cboxz,
              pre: this.smallestZ,
              post: this.smallestZ.post,
            };
            this.smallestZ.post!.pre = newPad;
            this.smallestZ.post = newPad;
            this.smallestZ.cumX -= this.cboxx;
          }
        }
      } else if (this.smallestZ.post === null) {
        // SITUATION-3: NO BOXES ON THE RIGHT
        const lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        const lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        const lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;

        if (this.cboxx === this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
            this.smallestZ.pre.post = null;
          } else {
            this.smallestZ.cumZ += this.cboxz;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX += this.cboxx;
          } else {
            const newPad: ScrapPad = {
              cumX: this.smallestZ.pre.cumX + this.cboxx,
              cumZ: this.smallestZ.cumZ + this.cboxz,
              pre: this.smallestZ.pre,
              post: this.smallestZ,
            };
            this.smallestZ.pre.post = newPad;
            this.smallestZ.pre = newPad;
          }
        }
      } else if (this.smallestZ.pre.cumZ === this.smallestZ.post.cumZ) {
        // SITUATION-4A: BOTH SIDES EQUAL
        const lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        const lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        const lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;

        if (this.cboxx === this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.post.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.post.cumX;
            if (this.smallestZ.post.post !== null) {
              this.smallestZ.pre.post = this.smallestZ.post.post;
              this.smallestZ.post.post.pre = this.smallestZ.pre;
            } else {
              this.smallestZ.pre.post = null;
            }
          } else {
            this.smallestZ.cumZ += this.cboxz;
          }
        } else if (this.smallestZ.pre.cumX < this.px - this.smallestZ.cumX) {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.cumX -= this.cboxx;
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.cumX;
          } else {
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;
            const newPad: ScrapPad = {
              cumX: this.smallestZ.pre.cumX + this.cboxx,
              cumZ: this.smallestZ.cumZ + this.cboxz,
              pre: this.smallestZ.pre,
              post: this.smallestZ,
            };
            this.smallestZ.pre.post = newPad;
            this.smallestZ.pre = newPad;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX += this.cboxx;
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;
          } else {
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.cumX - this.cboxx;
            const newPad: ScrapPad = {
              cumX: this.smallestZ.cumX,
              cumZ: this.smallestZ.cumZ + this.cboxz,
              pre: this.smallestZ,
              post: this.smallestZ.post,
            };
            this.smallestZ.post.pre = newPad;
            this.smallestZ.post = newPad;
            this.smallestZ.cumX -= this.cboxx;
          }
        }
      } else {
        // SITUATION-4B: BOTH SIDES UNEQUAL
        const lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        const lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        const lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;

        if (this.cboxx === this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
            this.smallestZ.pre.post = this.smallestZ.post;
            this.smallestZ.post.pre = this.smallestZ.pre;
          } else {
            this.smallestZ.cumZ += this.cboxz;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX += this.cboxx;
          } else if (this.smallestZ.cumZ + this.cboxz === this.smallestZ.post.cumZ) {
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.cumX - this.cboxx;
            this.smallestZ.cumX -= this.cboxx;
          } else {
            const newPad: ScrapPad = {
              cumX: this.smallestZ.pre.cumX + this.cboxx,
              cumZ: this.smallestZ.cumZ + this.cboxz,
              pre: this.smallestZ.pre,
              post: this.smallestZ,
            };
            this.smallestZ.pre.post = newPad;
            this.smallestZ.pre = newPad;
          }
        }
      }

      this.volumeCheck();
    }
  }

  private report(cLength: number, cWidth: number, cHeight: number): void {
    this.quit = false;

    switch (this.bestVariant) {
      case 1: this.px = cLength; this.py = cHeight; this.pz = cWidth;  break;
      case 2: this.px = cWidth;  this.py = cHeight; this.pz = cLength; break;
      case 3: this.px = cWidth;  this.py = cLength; this.pz = cHeight; break;
      case 4: this.px = cHeight; this.py = cLength; this.pz = cWidth;  break;
      case 5: this.px = cLength; this.py = cWidth;  this.pz = cHeight; break;
      case 6: this.px = cHeight; this.py = cWidth;  this.pz = cLength; break;
    }
    this.setVariantAxes(this.bestVariant);

    this.packingBest = true;

    this.layers = [];
    this.layers.push({ layerEval: -1, layerDim: 0 });
    this.listCandidateLayers();
    this.layers.sort((a, b) => a.layerEval - b.layerEval);

    this.packedVolume = 0;
    this.packedy = 0;
    this.packing = true;
    this.layerThickness = this.layers[this.bestIteration].layerDim;
    this.remainpy = this.py;
    this.remainpz = this.pz;

    for (let i = 1; i <= this.itemsToPackCount; i++) {
      this.itemsToPack[i].isPacked = false;
    }

    do {
      this.layerinlayer = 0;
      this.layerDone = false;
      this.packLayer();
      this.packedy += this.layerThickness;
      this.remainpy = this.py - this.packedy;

      if (this.layerinlayer > 0.0001) {
        this.prepackedy = this.packedy;
        this.preremainpy = this.remainpy;
        this.remainpy = this.layerThickness - this.prelayer;
        this.packedy = this.packedy - this.layerThickness + this.prelayer;
        this.remainpz = this.lilz;
        this.layerThickness = this.layerinlayer;
        this.layerDone = false;
        this.packLayer();
        this.packedy = this.prepackedy;
        this.remainpy = this.preremainpy;
        this.remainpz = this.pz;
      }

      if (!this.quit) {
        this.findLayer(this.remainpy);
      }
    } while (this.packing && !this.quit);
  }

  private volumeCheck(): void {
    this.itemsToPack[this.cboxi].isPacked = true;
    this.itemsToPack[this.cboxi].packDimX = this.cboxx;
    this.itemsToPack[this.cboxi].packDimY = this.cboxy;
    this.itemsToPack[this.cboxi].packDimZ = this.cboxz;
    this.packedVolume += this.itemsToPack[this.cboxi].volume;
    this.packedItemCount++;

    if (this.packingBest) {
      this.outputBoxList();
    } else if (this.packedVolume === this.totalContainerVolume || this.packedVolume === this.totalItemVolume) {
      this.packing = false;
      this.hundredPercentPacked = true;
    }
  }
}

// ── Public API ──

// ── Gravity Post-Processing ──

/**
 * Settle all placements downward so every item rests on a supporting surface.
 * Process bottom-to-top; for each item, find the highest top-surface of items
 * with XZ overlap below it. Items only move DOWN (or stay), never up.
 */
function applyGravity(placements: Placement[]): Placement[] {
  if (placements.length === 0) return placements;

  const sorted = [...placements].sort((a, b) => a.y - b.y || a.x - b.x);
  const settled: Placement[] = [];

  for (const p of sorted) {
    let supportY = 0;
    for (const s of settled) {
      const overlapX = Math.min(p.x + p.placedLength, s.x + s.placedLength) - Math.max(p.x, s.x);
      const overlapZ = Math.min(p.z + p.placedWidth, s.z + s.placedWidth) - Math.max(p.z, s.z);
      if (overlapX > 0.5 && overlapZ > 0.5) {
        const top = s.y + s.placedHeight;
        if (top <= p.y + 0.5) {
          supportY = Math.max(supportY, top);
        }
      }
    }
    settled.push({ ...p, y: supportY });
  }

  settled.sort((a, b) => a.sequence - b.sequence);
  return settled;
}

// ── Single-Container Packing ──

function solvePacking(container: Container, items: PackingItem[]): PackingResult {
  const expanded: PackItem[] = [];
  let idx = 0;
  for (const item of items) {
    for (let i = 0; i < item.quantity; i++) {
      idx++;
      expanded.push({
        index: idx,
        dim1: item.product.length,
        dim2: item.product.width,
        dim3: item.product.height,
        coordX: 0, coordY: 0, coordZ: 0,
        packDimX: 0, packDimY: 0, packDimZ: 0,
        isPacked: false,
        volume: item.product.length * item.product.width * item.product.height,
        productRef: item.product,
        allowRotation: item.product.allowRotation,
      });
    }
  }

  const algo = new EbAfit();
  const { packed, unpacked } = algo.run(
    container.innerLength,
    container.innerWidth,
    container.innerHeight,
    expanded
  );

  const rawPlacements: Placement[] = packed.map((p, i) => ({
    product: p.productRef,
    x: p.coordX,
    y: p.coordY,
    z: p.coordZ,
    placedLength: p.packDimX,
    placedWidth: p.packDimZ,
    placedHeight: p.packDimY,
    sequence: i + 1,
  }));

  const placements = applyGravity(rawPlacements);

  const unplacedCounts = new Map<string, { product: Product; count: number }>();
  for (const u of unpacked) {
    const existing = unplacedCounts.get(u.productRef.id);
    if (existing) {
      existing.count++;
    } else {
      unplacedCounts.set(u.productRef.id, { product: u.productRef, count: 1 });
    }
  }

  const unplacedItems: UnplacedItem[] = Array.from(unplacedCounts.values()).map(
    ({ product, count }) => ({ product, quantity: count })
  );

  const containerVolume = container.innerLength * container.innerWidth * container.innerHeight;
  const usedVolume = placements.reduce(
    (sum, p) => sum + p.placedLength * p.placedWidth * p.placedHeight, 0
  );

  return {
    container,
    placements,
    unplacedItems,
    utilization: containerVolume > 0 ? (usedVolume / containerVolume) * 100 : 0,
    totalPlaced: placements.length,
    totalUnplaced: unpacked.length,
  };
}

// ── Multi-Container Packing ──

export function solvePackingMulti(container: Container, items: PackingItem[]): PackingPlan {
  const results: PackingResult[] = [];
  let remaining: PackingItem[] = items.map(i => ({ ...i }));
  const MAX_CONTAINERS = 100;

  while (remaining.length > 0 && results.length < MAX_CONTAINERS) {
    const totalQty = remaining.reduce((s, i) => s + i.quantity, 0);
    if (totalQty === 0) break;

    const result = solvePacking(container, remaining);
    results.push(result);

    if (result.totalPlaced === 0) break;
    if (result.unplacedItems.length === 0) break;

    remaining = result.unplacedItems.map(u => ({
      product: u.product,
      quantity: u.quantity,
    }));
  }

  const totalItems = items.reduce((s, i) => s + i.quantity, 0);
  const totalPlaced = results.reduce((s, r) => s + r.totalPlaced, 0);
  const containerVol = container.innerLength * container.innerWidth * container.innerHeight;
  const totalUsedVol = results.reduce((s, r) =>
    s + r.placements.reduce((ps, p) => ps + p.placedLength * p.placedWidth * p.placedHeight, 0), 0);

  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    name: `装箱方案 ${new Date().toLocaleString('zh-CN')}`,
    createdAt: new Date().toISOString(),
    container,
    items,
    results,
    totalItems,
    totalPlaced,
    totalUnplaced: totalItems - totalPlaced,
    totalContainers: results.length,
    overallUtilization: results.length * containerVol > 0
      ? (totalUsedVol / (results.length * containerVol)) * 100
      : 0,
  };
}
