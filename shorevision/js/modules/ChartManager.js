// ChartManager — 负责 Chart.js 图表与图表模态框
export class ChartManager {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
    this.instances = new Map();
  }

  init() {
    if (window.Chart) {
      window.Chart.defaults.font.family = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
      window.Chart.defaults.font.size = 12;
      window.Chart.defaults.color = '#1f2a44';
    }
  }

  showChartModal(title, dataset) {
    const modal = this.app.dom.chartModal;
    const titleEl = document.getElementById('chart-modal-title');
    if (!modal || !this.app.dom.chartCanvas || !window.Chart) return;
    if (titleEl) titleEl.textContent = title || '统计图表';

    const ctx = this.app.dom.chartCanvas.getContext('2d');
    if (this.instances.has('modal')) {
      this.instances.get('modal').destroy();
    }
    this.instances.set('modal', new window.Chart(ctx, this.buildBarConfig(dataset)));

    modal.classList.add('active');
  }

  hideChartModal() {
    const modal = this.app.dom.chartModal;
    if (modal) modal.classList.remove('active');
  }

  buildBarConfig(dataset) {
    const labels = dataset?.labels || ['低', '较低', '中', '较高', '高'];
    const values = dataset?.values || [12, 22, 18, 10, 6];
    return {
      type: 'bar',
      data: { labels, datasets: [{ label: '面积 (km²)', data: values, backgroundColor: '#50b6ff' }] },
      options: { responsive: true, plugins: { legend: { display: false } } },
    };
  }
}








