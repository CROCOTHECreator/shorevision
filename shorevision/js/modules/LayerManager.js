// LayerManager — 负责图层与样式控制（海岸线/脆弱性/淹没）
export class LayerManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   * @param {import('./DataManager').DataManager} dataManager
   */
  constructor(app, dataManager) {
    this.app = app;
    this.map = null;
    this.dataManager = dataManager;
  }

  init(map) {
    this.map = map;
    this.addCoastline(this.dataManager.coastline);
    this.addVulnerability(this.dataManager.vulnerability);
    this.addInundationAll(this.dataManager.inundation);
    this.bindLayerDom();
  }

  // ------------------------- 图层添加 -------------------------
  addCoastline(data) {
    const map = this.map; if (!map || !data) return;
    if (!map.getSource('coastline')) {
      map.addSource('coastline', { type: 'geojson', data });
    }
    if (!map.getLayer('coastline-layer')) {
      map.addLayer({
        id: 'coastline-layer',
        type: 'line',
        source: 'coastline',
        layout: { visibility: 'visible' },
        paint: {
          'line-color': '#00bcd4',
          'line-width': 2.0,
          'line-opacity': 1.0,
        },
      });
    }
  }

  addVulnerability(data) {
    const map = this.map; if (!map || !data) return;
    if (!map.getSource('vulnerability')) {
      map.addSource('vulnerability', { type: 'geojson', data });
    }
    if (!map.getLayer('vulnerability-layer')) {
      map.addLayer({
        id: 'vulnerability-layer',
        type: 'fill',
        source: 'vulnerability',
        layout: { visibility: 'visible' },
        paint: {
          'fill-color': [
            'interpolate', ['linear'], ['get', 'vulnerability_score'],
            0, '#edf8fb',
            0.25, '#b2e2e2',
            0.5, '#66c2a4',
            0.75, '#2ca25f',
            1.0, '#006d2c'
          ],
          'fill-opacity': 0.6,
        },
      });
    }
    if (!map.getLayer('vulnerability-outline')) {
      map.addLayer({
        id: 'vulnerability-outline',
        type: 'line',
        source: 'vulnerability',
        layout: { visibility: 'visible' },
        paint: {
          'line-color': '#0f2543',
          'line-width': 0.8,
          'line-opacity': 0.8,
        },
      });
    }
  }

  addInundationAll(yearToData) {
    const map = this.map; if (!map) return;
    const years = Object.keys(yearToData || {});
    years.forEach((year) => {
      const sourceId = `inundation-${year}`;
      const layerId = `inundation-layer-${year}`;
      const data = yearToData[year];
      if (!map.getSource(sourceId)) {
        map.addSource(sourceId, { type: 'geojson', data });
      }
      if (!map.getLayer(layerId)) {
        map.addLayer({
          id: layerId,
          type: 'fill',
          source: sourceId,
          layout: { visibility: 'none' },
          paint: { 'fill-color': '#007cbf', 'fill-opacity': 0.7 },
        });
      }
    });
  }

  updateVulnerabilityData(newData) {
    const map = this.map; if (!map) return;
    if (map.getSource('vulnerability')) {
      map.getSource('vulnerability').setData(newData);
    }
  }

  // ------------------------- 交互控制 -------------------------
  bindLayerDom() {
    const d = this.app.dom;

    if (d.coastlineCheckbox) {
      d.coastlineCheckbox.addEventListener('change', (e) => {
        const vis = e.target.checked ? 'visible' : 'none';
        if (this.map.getLayer('coastline-layer')) this.map.setLayoutProperty('coastline-layer', 'visibility', vis);
        if (d.coastlineOpacityInput) d.coastlineOpacityInput.disabled = vis === 'none';
        this.app.showStatus(e.target.checked ? '👁️ 海岸线已显示' : '🙈 海岸线已隐藏');
      });
    }

    if (d.coastlineOpacityInput) {
      d.coastlineOpacityInput.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value) || 1;
        if (this.map.getLayer('coastline-layer')) {
          this.map.setPaintProperty('coastline-layer', 'line-opacity', value);
        }
        this.app.showStatus(`🎚️ 海岸线透明度：${value.toFixed(1)}`);
      });
    }

    if (d.vulnerabilityCheckbox) {
      d.vulnerabilityCheckbox.addEventListener('change', (e) => {
        const vis = e.target.checked ? 'visible' : 'none';
        ['vulnerability-layer', 'vulnerability-outline'].forEach((id) => {
          if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', vis);
        });
        if (d.vulnerabilityOpacityInput) d.vulnerabilityOpacityInput.disabled = vis === 'none';
        this.app.showStatus(e.target.checked ? '🛡️ 脆弱性评估已显示' : '🙈 脆弱性评估已隐藏');
      });
    }

    if (d.vulnerabilityOpacityInput) {
      d.vulnerabilityOpacityInput.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value) || 0.6;
        if (this.map.getLayer('vulnerability-layer')) this.map.setPaintProperty('vulnerability-layer', 'fill-opacity', value);
        if (this.map.getLayer('vulnerability-outline')) this.map.setPaintProperty('vulnerability-outline', 'line-opacity', Math.min(1, value + 0.2));
        this.app.showStatus(`🎚️ 脆弱性透明度：${value.toFixed(2)}`);
      });
    }
  }

  /**
   * 显示指定年份的淹没图层（其余隐藏）
   */
  showInundationYear(year) {
    const years = this.app.config.scenarioYears.map(String);
    years.forEach((y) => {
      const id = `inundation-layer-${y}`;
      if (this.map.getLayer(id)) {
        const shouldShow = this.app.state.isScenarioActive && y === String(year);
        this.map.setLayoutProperty(id, 'visibility', shouldShow ? 'visible' : 'none');
      }
    });
  }
}








