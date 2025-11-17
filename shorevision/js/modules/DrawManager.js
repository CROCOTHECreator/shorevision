// DrawManager — 负责 Mapbox Draw 初始化与量测/工程绘制事件
export class DrawManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
    this.map = null;
    this.draw = null;
  }

  init(map) {
    this.map = map;
    const { MapboxDraw } = window;
    if (!MapboxDraw) throw new Error('MapboxDraw 未加载');

    this.draw = new MapboxDraw({ displayControlsDefault: false, controls: {}, styles: this.getStyles() });
    this.map.addControl(this.draw, 'top-left');

    // 事件绑定（简单量测/绘制）
    this.map.on('draw.create', (e) => this.onDrawChange(e));
    this.map.on('draw.update', (e) => this.onDrawChange(e));
    this.map.on('draw.delete', () => this.updateMeasurementInfo(null));

    this.app.draw = this.draw;
  }

  getStyles() {
    // 轻量样式定义
    return [
      {
        id: 'gl-draw-polygon-fill',
        type: 'fill',
        filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
        paint: { 'fill-color': '#D20C0C', 'fill-outline-color': '#D20C0C', 'fill-opacity': 0.1 },
      },
      {
        id: 'gl-draw-polygon-stroke-active',
        type: 'line',
        filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#D20C0C', 'line-width': 2 },
      },
      {
        id: 'gl-draw-line-active',
        type: 'line',
        filter: ['all', ['==', '$type', 'LineString'], ['!=', 'mode', 'static']],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#D20C0C', 'line-dasharray': [0.2, 2], 'line-width': 2 },
      },
      {
        id: 'gl-draw-polygon-midpoint',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'midpoint']],
        paint: { 'circle-radius': 3, 'circle-color': '#fbb03b' },
      },
      {
        id: 'gl-draw-polygon-and-line-vertex-active',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'vertex'], ['!=', 'mode', 'static']],
        paint: { 'circle-radius': 4, 'circle-color': '#fff', 'circle-stroke-color': '#D20C0C', 'circle-stroke-width': 2 },
      },
    ];
  }

  onDrawChange(e) {
    const feature = e?.features?.[0];
    this.updateMeasurementInfo(feature || null);
  }

  updateMeasurementInfo(feature) {
    const box = this.app.dom.measurementInfo;
    if (!box) return;

    if (!feature) {
      box.classList.remove('visible');
      box.innerHTML = '';
      return;
    }

    const { turf } = window;
    const isLine = feature.geometry?.type === 'LineString';
    const isPoly = feature.geometry?.type === 'Polygon';
    let html = '<h4>量测结果</h4>';
    if (isLine && turf) {
      const lengthKm = turf.length(feature, { units: 'kilometers' });
      html += `<p>长度：${lengthKm.toFixed(3)} km</p>`;
    }
    if (isPoly && turf) {
      const areaSqKm = turf.area(feature) / 1e6;
      html += `<p>面积：${areaSqKm.toFixed(3)} km²</p>`;
    }
    box.innerHTML = html;
    box.classList.add('visible');
  }

  startMeasure(mode) {
    if (!this.draw) return;
    if (mode === 'distance') this.draw.changeMode('draw_line_string');
    if (mode === 'area') this.draw.changeMode('draw_polygon');
  }

  clearAll() {
    if (this.draw) this.draw.deleteAll();
    this.updateMeasurementInfo(null);
  }
}








