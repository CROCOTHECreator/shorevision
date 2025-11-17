// MapManager — 负责地图实例的创建、基础控件与地形/天空等全局图层
export class MapManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
    this.map = null;
  }

  async init() {
    const { mapboxgl } = window;
    const token = this.app.options.mapboxToken || this.app.config.accessToken || '';
    if (!mapboxgl) throw new Error('Mapbox GL JS 未加载');
    if (!token) this.app.logger.warn('Mapbox Token 未配置，可能导致底图不可用');

    mapboxgl.accessToken = token;

    this.map = new mapboxgl.Map({
      container: 'map',
      style: `mapbox://styles/mapbox/${this.app.config.mapStyle}`,
      center: this.app.config.initialView.center,
      zoom: this.app.config.initialView.zoom,
      pitch: 0,
      bearing: 0,
      antialias: true,
    });

    // 基础控件
    this.map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    this.map.addControl(new mapboxgl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    this.map.addControl(new mapboxgl.FullscreenControl(), 'top-right');

    await new Promise((resolve) => {
      this.map.on('load', () => {
        this.app.logger.info('地图已加载');
        this.prepareAtmosphere();
        // 某些布局下容器初次渲染宽高为 0，延迟触发 resize 可恢复绘制
        requestAnimationFrame(() => this.map.resize());
        setTimeout(() => this.map.resize(), 200);
        resolve();
      });
    });

    return this.map;
  }

  prepareAtmosphere() {
    const map = this.map;
    if (!map) return;

    if (!map.getSource('mapbox-dem')) {
      map.addSource('mapbox-dem', {
        type: 'raster-dem',
        url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
        tileSize: 512,
        maxzoom: 14,
      });
    }

    if (!map.getLayer('sky-layer')) {
      map.addLayer({
        id: 'sky-layer',
        type: 'sky',
        paint: {
          'sky-type': 'atmosphere',
          'sky-atmosphere-sun': [0.0, 0.0],
          'sky-atmosphere-sun-intensity': 15,
        },
      });
    }

    if (!map.getFog()) {
      map.setFog({
        range: [0.6, 10],
        color: 'rgba(210, 233, 255, 0.7)',
        'horizon-blend': 0.2,
      });
    }
  }

  /**
   * 切换 3D 地形
   * @param {boolean} enable
   */
  setTerrain(enable) {
    const map = this.map;
    if (!map) return;
    if (enable) {
      map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 });
      map.easeTo({ pitch: 60, bearing: map.getBearing(), duration: 600 });
    } else {
      map.setTerrain(null);
      map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    }
  }
}


