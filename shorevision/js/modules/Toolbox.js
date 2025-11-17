// Toolbox — 地图工具栏：首页/比例锁/查询/量测/情景/3D/截图/清除
export class Toolbox {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
  }

  bind() {
    const bar = this.app.dom.mapToolbar; if (!bar) return;
    bar.addEventListener('click', (evt) => {
      const btn = evt.target.closest('button');
      if (!btn) return;
      const action = btn.dataset.action;
      switch (action) {
        case 'home': this.goHome(); break;
        case 'scale-lock': this.toggleScaleLock(btn); break;
        case 'query': this.toggleQuery(); break;
        case 'measure-distance': this.app.drawManager?.startMeasure('distance'); break;
        case 'measure-area': this.app.drawManager?.startMeasure('area'); break;
        case 'scenario': this.toggleScenario(btn); break;
        case 'toggle-3d': this.toggle3D(btn); break;
        case 'guide': this.app.showStatus('📖 打开操作指南'); break; // 占位
        case 'screenshot': this.screenshot(); break;
        case 'clear': this.clear(); break;
        default: break;
      }
    });
  }

  goHome() {
    const { center, zoom } = this.app.config.initialView;
    this.app.map?.flyTo({ center, zoom, speed: 1.2 });
  }

  toggleScaleLock(btn) {
    this.app.state.scaleLocked = !this.app.state.scaleLocked;
    this.syncIcon(btn);
    this.app.showStatus(this.app.state.scaleLocked ? '🔒 比例尺已锁定' : '🔓 比例尺已解锁');
  }

  toggleQuery() {
    this.app.state.isQueryActive = !this.app.state.isQueryActive;
    this.app.showStatus(this.app.state.isQueryActive ? '🔍 查询已启用' : '🔎 查询已关闭');
  }

  toggleScenario(btn) {
    const panel = this.app.dom.timelinePanel;
    this.app.state.isScenarioActive = !this.app.state.isScenarioActive;
    if (panel) panel.classList.toggle('hidden', !this.app.state.isScenarioActive);
    this.syncIcon(btn);
    // 默认刷新当前年份
    const years = this.app.config.scenarioYears;
    const idx = Number(this.app.dom.timelineSlider?.value || 0);
    const y = years[Math.min(Math.max(idx, 0), years.length - 1)];
    this.app.layerManager.showInundationYear(String(y));
    this.app.showStatus(this.app.state.isScenarioActive ? '▶️ 情景预测 已开启' : '⏹ 情景预测 已关闭');
  }

  toggle3D(btn) {
    this.app.state.is3D = !this.app.state.is3D;
    this.app.mapManager?.setTerrain(this.app.state.is3D);
    this.syncIcon(btn);
    this.app.showStatus(this.app.state.is3D ? '🧊 3D 地形 已开启' : '🧊 3D 地形 已关闭');
  }

  screenshot() {
    const canvas = this.app.map?.getCanvas();
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('about:blank');
    if (win) {
      win.document.write(`<img src="${dataUrl}" alt="map screenshot"/>`);
    }
    this.app.showStatus('📸 已生成截图');
  }

  clear() {
    this.app.drawManager?.clearAll();
    this.app.showStatus('🧹 已清除绘制/高亮');
  }

  syncIcon(btn) {
    if (!btn) return;
    const activeIcon = btn.dataset.iconActive;
    const inactiveIcon = btn.dataset.iconInactive;
    const i = btn.querySelector('i');
    if (!i) return;
    const isOn = this.app.state.isScenarioActive || this.app.state.scaleLocked || this.app.state.is3D;
    if (activeIcon && inactiveIcon) {
      i.className = isOn ? activeIcon : inactiveIcon;
    }
  }
}








