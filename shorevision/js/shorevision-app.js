// ShoreVisionApp 核心框架（阶段 1：骨架搭建）
// ------------------------------------------------------------
// 说明：
//  1. 本文件用于逐步将现有的 initShoreVision 逻辑迁移到类化架构。
//  2. 当前阶段先构建类骨架、状态容器、DOM 绑定与第三方资源加载流程。
//  3. 后续阶段将把地图初始化、交互事件、业务模块等逐步迁移至本类。

import { MapManager } from './modules/MapManager.js';
import { DataManager } from './modules/DataManager.js';
import { LayerManager } from './modules/LayerManager.js';
import { DrawManager } from './modules/DrawManager.js';
import { UIEvents } from './modules/UIEvents.js';
import { ChartManager } from './modules/ChartManager.js';
import { Toolbox } from './modules/Toolbox.js';
import { ReportManager } from './modules/ReportManager.js';

export class ShoreVisionApp {
  constructor(options = {}) {
    /**
     * 基础配置
     * @type {{debug:boolean, mapboxToken:string|undefined}}
     */
    this.options = {
      debug: Boolean(options.debug),
      mapboxToken: options.mapboxToken || window.mapboxgl?.accessToken || '',
    };

    /** @type {Record<string, HTMLElement|null>} */
    this.dom = {};

    /** @type {Record<string, number|boolean|null|object>} */
    this.state = {
      is3D: false,
      isLoggedIn: false,
      isQueryActive: false,
      isScenarioActive: false,
      scaleLocked: false,
      measurementMode: null,
      activeDrawMode: null,
      activeInundationYear: '2030',
      seawallFeature: null,
      lastStatusTimer: null,
    };

    /** Mapbox 相关引用 */
    this.map = null;
    this.draw = null;

    /** 统计与缓存 */
    this.caches = {
      coastline: null,
      vulnerability: null,
      inundation: {},
      charts: new Map(),
    };

    /** 统一日志输出 */
    this.logger = this.createLogger('[ShoreVisionApp]');

    /** 配置 */
    this.config = {
      scenarioYears: [2030, 2050, 2080, 2100],
      initialView: { center: [121.6, 31.1], zoom: 7.2 },
      mapStyle: 'satellite-streets-v12',
      accessToken: this.options.mapboxToken || 'pk.eyJ1IjoidnNkcmhyciIsImEiOiJjbWhiZmxxaDIwdzM3MmxzaDA1ZDdtNGprIn0.2x0WYG-K2RBCus6hm_Xjxw',
      // scenarioDataMode: 'fallback' | 'auto'
      // fallback: 使用内置示例几何（无网络请求、无 404）
      // auto:     若存在 inundation_*.geojson 则加载，否则回退到示例
      scenarioDataMode: 'fallback',
      defaultWeights: { exposure: 0.5, sensitivity: 0.3, adaptability: 0.2 },
    };

    /** 模块 */
    this.mapManager = null;
    this.dataManager = null;
    this.layerManager = null;
    this.drawManager = null;
    this.uiEvents = null;
    this.chartManager = null;
    this.toolbox = null;
    this.reportManager = null;
  }

  /**
   * 初始化主流程（阶段 1：仅完成依赖加载 + DOM 绑定）
   */
  async init() {
    this.logger.info('初始化开始');

    // 1) 第三方库 & DOM
    await this.loadThirdPartyAssets();
    this.bindDomElements();

    // 2) 地图
    this.mapManager = new MapManager(this);
    this.map = await this.mapManager.init();

    // 3) 数据
    this.dataManager = new DataManager(this);
    await this.dataManager.loadInitial();

    // 4) 图层
    this.layerManager = new LayerManager(this, this.dataManager);
    this.layerManager.init(this.map);

    // 5) 绘制/工具
    this.drawManager = new DrawManager(this);
    this.drawManager.init(this.map);

    this.toolbox = new Toolbox(this);
    this.toolbox.bind();

    // 6) UI 事件
    this.uiEvents = new UIEvents(this);
    this.uiEvents.bindAll();

    // 7) 图表/报告
    this.chartManager = new ChartManager(this);
    this.chartManager.init();

    this.reportManager = new ReportManager(this);
    this.reportManager.init();

    // 8) 初始状态
    this.showStatus('🌊 ShoreVision 地图已准备就绪');
  }

  /**
   * 注册 DOM 元素
   */
  bindDomElements() {
    const domRegistry = {
      statusBanner: '#status-banner',
      mapContainer: '#map',
      mapToolbar: '#map-toolbar',
      measurementInfo: '#measurement-info',
      timelinePanel: '#timeline-panel',
      timelineSlider: '#timeline-slider',
      chartModal: '#chart-modal',
      chartCanvas: '#report-chart-canvas',
      chartModalTitle: '#chart-modal-title',
      assessmentWizardModal: '#assessment-wizard-modal',
      drawSeawallBtn: '#draw-seawall-btn',
      runAssessmentBtn: '#run-assessment-btn',
      assessmentScenarioSelect: '#assessment-scenario',
      chartPanel: '#chart-panel',
      exportPanel: '#export-panel',
      queryPanel: '#query-panel',
      historyPanel: '#history-panel',
      animationPanel: '#animation-panel',
      toastContainer: '#toast-container',
      loadingOverlay: '#loading-overlay',
    };

    Object.entries(domRegistry).forEach(([key, selector]) => {
      this.dom[key] = document.querySelector(selector);
    });
  }

  /**
   * 加载第三方依赖（Mapbox Draw / Turf / Chart.js 等）
   */
  async loadThirdPartyAssets() {
    const tasks = [];

    // Mapbox Draw 样式
    tasks.push(this.loadStylesheet(
      './libs/mapbox-gl-draw.css',
      'https://unpkg.com/@mapbox/mapbox-gl-draw@1.4.2/dist/mapbox-gl-draw.css'
    ));

    // Mapbox Draw
    tasks.push(this.loadScript(
      './libs/mapbox-gl-draw.min.js',
      'https://unpkg.com/@mapbox/mapbox-gl-draw@1.4.2/dist/mapbox-gl-draw.js',
      { globalName: 'MapboxDraw', required: true }
    ));

    // Turf.js
    tasks.push(this.loadScript(
      './libs/turf.min.js',
      'https://cdn.jsdelivr.net/npm/@turf/turf@6.5.0/turf.min.js',
      { globalName: 'turf', required: true }
    ));

    // Mapbox Language 插件（非强制）
    tasks.push(this.loadScript(
      './libs/mapbox-gl-language.min.js',
      'https://unpkg.com/mapbox-gl-language@1.0.0/dist/mapbox-gl-language.min.js',
      { globalName: 'MapboxLanguage', required: false }
    ));

    // Chart.js（若页面未提前加载）
    if (!window.Chart) {
      tasks.push(this.loadScript(
        null,
        'https://cdn.jsdelivr.net/npm/chart.js',
        { globalName: 'Chart', required: false }
      ));
    }

    await Promise.all(tasks);
  }

  /**
   * 统一的状态提示（可直接复用旧脚本中的 UI）
   */
  showStatus(message, duration = 2600) {
    const banner = this.dom.statusBanner;
    if (!banner) return;

    banner.textContent = message;
    banner.classList.add('visible');

    if (this.state.lastStatusTimer) {
      clearTimeout(this.state.lastStatusTimer);
    }

    this.state.lastStatusTimer = window.setTimeout(() => {
      banner.classList.remove('visible');
      this.state.lastStatusTimer = null;
    }, duration);
  }

  /**
   * 简易 Logger
   */
  createLogger(prefix = '') {
    const format = (level, args) => {
      if (!this.options.debug && level === 'debug') return;
      // eslint-disable-next-line no-console
      console[level](`${prefix}`, ...args);
    };

    return {
      info: (...args) => format('info', args),
      warn: (...args) => format('warn', args),
      error: (...args) => format('error', args),
      debug: (...args) => format('debug', args),
    };
  }

  /**
   * 动态加载样式
   */
  loadStylesheet(primary, fallback) {
    return new Promise(resolve => {
      if (!primary && !fallback) {
        resolve();
        return;
      }

      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = primary || fallback;
      link.onload = () => resolve();
      link.onerror = () => {
        if (fallback && fallback !== link.href) {
          link.remove();
          const fallbackLink = document.createElement('link');
          fallbackLink.rel = 'stylesheet';
          fallbackLink.href = fallback;
          fallbackLink.onload = () => resolve();
          fallbackLink.onerror = () => resolve();
          document.head.appendChild(fallbackLink);
        } else {
          resolve();
        }
      };
      document.head.appendChild(link);
    });
  }

  /**
   * 动态加载脚本
   */
  loadScript(primary, fallback, options = {}) {
    const { globalName, required = false } = options;

    const attempt = (src, label) => new Promise((resolve, reject) => {
      if (!src) {
        resolve(false);
        return;
      }

      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        if (globalName && typeof window[globalName] === 'undefined') {
          const message = `${label} 脚本已加载，但未找到全局对象 ${globalName}`;
          if (required) {
            reject(new Error(message));
          } else {
            this.logger.warn(message);
            resolve(false);
          }
        } else {
          resolve(true);
        }
      };
      script.onerror = () => {
        const message = `${label} 脚本加载失败：${src}`;
        if (required) {
          reject(new Error(message));
        } else {
          this.logger.warn(message);
          resolve(false);
        }
      };
      document.head.appendChild(script);
    });

    return attempt(primary, '本地').catch(error => {
      this.logger.warn(error.message);
      if (fallback) {
        return attempt(fallback, 'CDN');
      }
      if (required) {
        throw error;
      }
      return false;
    });
  }
}

/**
 * 暴露给浏览器全局，方便逐步迁移旧代码
 */
if (!window.ShoreVisionApp) {
  window.ShoreVisionApp = ShoreVisionApp;
}


