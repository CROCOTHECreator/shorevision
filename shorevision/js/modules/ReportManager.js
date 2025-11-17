// ReportManager — 负责报告预览与导出（轻量占位实现）
export class ReportManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
  }

  init() {
    const pdfBtn = document.getElementById('export-pdf-btn');
    const wordBtn = document.getElementById('export-word-btn');
    if (pdfBtn) pdfBtn.addEventListener('click', () => this.exportPNGLike('pdf'));
    if (wordBtn) wordBtn.addEventListener('click', () => this.exportPNGLike('docx'));
  }

  renderPreview() {
    const container = document.getElementById('report-preview');
    if (!container) return;
    const year = this.app.config.scenarioYears[Math.min(Math.max(Number(this.app.dom.timelineSlider?.value || 0), 0), this.app.config.scenarioYears.length - 1)];
    container.innerHTML = `
      <h3>ShoreVision 风险评估摘要</h3>
      <p>当前情景年份：<strong>${year}</strong></p>
      <p>脆弱性图层：<strong>${this.app.map?.getLayer('vulnerability-layer') ? '已加载' : '未加载'}</strong></p>
      <p>淹没区域：<strong>${this.app.state.isScenarioActive ? '显示中' : '隐藏'}</strong></p>
    `;
  }

  exportPNGLike(format) {
    const canvas = this.app.map?.getCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `ShoreVision_导出_${Date.now()}.png`;
    link.click();
    this.app.showStatus(`🧾 已导出 ${format.toUpperCase()}（示例：PNG 截图）`);
  }
}








