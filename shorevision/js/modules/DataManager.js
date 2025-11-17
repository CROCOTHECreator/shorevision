// DataManager — 负责数据加载与示例数据构造
export class DataManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
    this.coastline = null;
    this.vulnerability = null;
    this.inundation = {}; // year -> FeatureCollection
  }

  async loadInitial() {
    await this.loadCoastline();
    await this.loadVulnerability();
    await this.loadInundationAll();
  }

  async loadCoastline() {
    try {
      const resp = await fetch('./coastline.geojson');
      if (!resp.ok) throw new Error(resp.statusText || '加载失败');
      this.coastline = await resp.json();
    } catch (e) {
      this.app.logger.warn('海岸线加载失败，生成示例数据');
      this.coastline = this.buildCoastlineFallback();
    }
    return this.coastline;
  }

  async loadVulnerability() {
    // 优先基于海岸线生成一个示例面数据（包含 vulnerability_score 与 year）
    this.vulnerability = this.buildVulnerabilityFromCoastline(this.coastline || this.buildCoastlineFallback());
    return this.vulnerability;
  }

  async loadInundationAll() {
    const years = this.app.config.scenarioYears.map(String);
    const mode = this.app.config.scenarioDataMode || 'fallback';

    if (mode === 'fallback') {
      years.forEach((year) => {
        this.inundation[year] = this.buildInundationFallback(year);
      });
      return this.inundation;
    }

    await Promise.all(years.map(async (year) => {
      try {
        const url = `inundation_${year}.geojson`;
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(resp.statusText || '加载失败');
        this.inundation[year] = await resp.json();
      } catch (e) {
        this.app.logger.warn(`情景 ${year} 数据加载失败，使用示例图形`);
        this.inundation[year] = this.buildInundationFallback(year);
      }
    }));
    return this.inundation;
  }

  // ------------------------- Fallback 生成器 -------------------------
  buildCoastlineFallback() {
    // 简化：在初始中心点附近生成一条折线
    const [lng, lat] = this.app.config.initialView.center;
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: '示例海岸线' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [lng - 0.8, lat - 0.3],
              [lng - 0.3, lat - 0.1],
              [lng + 0.2, lat + 0.0],
              [lng + 0.6, lat + 0.2],
            ],
          },
        },
      ],
    };
  }

  buildVulnerabilityFromCoastline(coastline) {
    // 生成三个带不同风险值的矩形面，附带不同年份
    const [lng, lat] = this.app.config.initialView.center;
    const polys = [
      { dx: -0.35, dy: -0.18, w: 0.3, h: 0.2, score: 0.2, year: 2030 },
      { dx: 0.0, dy: -0.05, w: 0.35, h: 0.25, score: 0.55, year: 2050 },
      { dx: 0.35, dy: 0.15, w: 0.4, h: 0.3, score: 0.82, year: 2080 },
    ];
    return {
      type: 'FeatureCollection',
      features: polys.map((p, idx) => ({
        type: 'Feature',
        properties: {
          id: `v_${idx + 1}`,
          vulnerability_score: p.score,
          exposure: Math.min(1, p.score + 0.1),
          sensitivity: Math.max(0, p.score - 0.1),
          adaptability: Math.max(0, 1 - p.score),
          year: p.year,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [lng + p.dx - p.w / 2, lat + p.dy - p.h / 2],
            [lng + p.dx + p.w / 2, lat + p.dy - p.h / 2],
            [lng + p.dx + p.w / 2, lat + p.dy + p.h / 2],
            [lng + p.dx - p.w / 2, lat + p.dy + p.h / 2],
            [lng + p.dx - p.w / 2, lat + p.dy - p.h / 2],
          ]],
        },
      }))
    };
  }

  buildInundationFallback(year) {
    const [lng, lat] = this.app.config.initialView.center;
    const factor = ({ '2030': 0.18, '2050': 0.28, '2080': 0.38, '2100': 0.5 })[String(year)] || 0.2;
    const halfW = factor;
    const halfH = factor * 0.7;
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { year: Number(year) },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [lng - halfW, lat - halfH],
              [lng + halfW, lat - halfH],
              [lng + halfW, lat + halfH],
              [lng - halfW, lat + halfH],
              [lng - halfW, lat - halfH],
            ]],
          },
        },
      ],
    };
  }
}


