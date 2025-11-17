// UIEvents — 负责通用 DOM 交互（导航、时间轴、导入向导等）
export class UIEvents {
  /**
   * @param {import('../shorevision-app').ShoreVisionApp} app
   */
  constructor(app) {
    this.app = app;
  }

  bindAll() {
    this.bindNavigation();
    this.bindTimeline();
    this.bindImportWizard();
    this.bindConfigWeights();
    this.bindAssessment();
    this.bindModalClose();
  }

  bindNavigation() {
    const buttons = document.querySelectorAll('.module-link');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const nav = btn.dataset.nav || 'home';
        this.app.state.currentModule = nav;
        this.app.showStatus(`🔀 已切换到模块：${btn.textContent?.trim() || nav}`);
      });
    });
  }

  bindTimeline() {
    const slider = this.app.dom.timelineSlider;
    const labels = document.querySelectorAll('.timeline-labels span');
    if (!slider) return;

    slider.addEventListener('input', (e) => {
      if (!this.app.state.isScenarioActive) return;
      const index = Number.parseInt(e.target.value, 10) || 0;
      const years = this.app.config.scenarioYears;
      const selectedYear = years[Math.min(Math.max(index, 0), years.length - 1)];

      labels.forEach((span) => span.classList.toggle('active', Number(span.dataset.year) === selectedYear));
      // 过滤脆弱性
      if (this.app.map.getLayer('vulnerability-layer')) {
        this.app.map.setFilter('vulnerability-layer', ['<=', ['get', 'year'], selectedYear]);
      }
      this.app.layerManager.showInundationYear(String(selectedYear));
      this.app.showStatus(`情景模拟：显示 ${selectedYear} 年及以前的数据。`);
    });
  }

  bindImportWizard() {
    const modal = this.app.dom.importWizardModal;
    const closeBtn = this.app.dom.importWizardCloseBtn;
    const upload = this.app.dom.geojsonUploadInput;
    const addBtn = this.app.dom.addDatasetBtn;
    if (addBtn && modal) {
      addBtn.addEventListener('click', () => {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        if (upload) {
          upload.value = '';
          upload.focus();
        }
      });
    }
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
      });
    }
    if (upload) {
      upload.addEventListener('change', (event) => this.handleGeojsonUpload(event));
    }
  }

  bindConfigWeights() {
    const d = this.app.dom;
    const updateLabel = (input, labelId) => {
      const label = document.getElementById(labelId);
      if (!input || !label) return;
      label.textContent = Number.parseFloat(input.value || '0').toFixed(2);
    };
    if (d.exposureWeight) d.exposureWeight.addEventListener('input', () => updateLabel(d.exposureWeight, 'exposure-weight-value'));
    if (d.sensitivityWeight) d.sensitivityWeight.addEventListener('input', () => updateLabel(d.sensitivityWeight, 'sensitivity-weight-value'));
    if (d.adaptabilityWeight) d.adaptabilityWeight.addEventListener('input', () => updateLabel(d.adaptabilityWeight, 'adaptability-weight-value'));
  }

  handleGeojsonUpload(event) {
    const input = event?.target;
    const file = input && input.files ? input.files[0] : null;
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (err) {
        this.app.showStatus('❌ GeoJSON 解析失败');
        if (input) input.value = '';
        return;
      }
      if (!parsed || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features) || !parsed.features.length) {
        this.app.showStatus('❌ 文件无效（需要 FeatureCollection）');
        if (input) input.value = '';
        return;
      }
      const hasScore = parsed.features.some(f => f?.properties && typeof f.properties.vulnerability_score !== 'undefined');
      if (!hasScore) {
        this.app.showStatus('❌ 需要包含 vulnerability_score 属性');
        if (input) input.value = '';
        return;
      }
      this.app.layerManager.updateVulnerabilityData(parsed);
      this.app.showStatus('✅ 已导入脆弱性数据');
    };
    reader.readAsText(file);
  }

  bindAssessment() {
    const startBtn = document.getElementById('start-eval-btn');
    const wizard = document.getElementById('assessment-wizard-modal');
    const runBtn = document.getElementById('run-assessment-btn');
    if (startBtn && wizard) {
      startBtn.addEventListener('click', () => wizard.classList.add('active'));
    }
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        // 简单模拟：显示图表模态框
        this.app.chartManager?.showChartModal('风险评估统计', {
          labels: ['低', '较低', '中', '较高', '高'],
          values: [20, 32, 18, 12, 6],
        });
        wizard?.classList.remove('active');
        this.app.showStatus('✅ 风险评估完成（示例数据）');
      });
    }
  }

  bindModalClose() {
    document.querySelectorAll('[data-close-wizard]')?.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.closeWizard;
        const m = document.getElementById(`${target}-modal`);
        m?.classList.remove('active');
      });
    });
  }

  bindLayerMenus() {
    const vulnBtn = document.querySelector('[data-layer-menu="vulnerability"]');
    if (vulnBtn) {
      vulnBtn.addEventListener('click', () => {
        this.app.chartManager?.showChartModal('脆弱性分级统计', {
          labels: ['0-0.2', '0.2-0.4', '0.4-0.6', '0.6-0.8', '0.8-1.0'],
          values: [8, 16, 22, 12, 4],
        });
      });
    }
    const inundationBtn = document.querySelector('[data-layer-menu="inundation"]');
    if (inundationBtn) {
      inundationBtn.addEventListener('click', () => {
        this.app.chartManager?.showChartModal('淹没面积演变', {
          labels: this.app.config.scenarioYears.map(String),
          values: [12, 18, 26, 34],
        });
      });
    }
  }
}


