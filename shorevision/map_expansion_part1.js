// =========================================================================
// ShoreVision 平台 - JavaScript扩展代码 Part 1
// 此文件包含要添加到map.html的核心功能代码
// =========================================================================

    function showStatus(message, duration = 2600) {
      if (!statusBanner) return;
      clearTimeout(bannerTimer);
      statusBanner.textContent = message;
      statusBanner.classList.add('visible');
      bannerTimer = setTimeout(() => {
        statusBanner.classList.remove('visible');
      }, duration);
    }

    /**
     * 关闭所有活动的弹出窗口
     */
    function closeAllPopups() {
      activePopups.forEach(popup => popup.remove());
      activePopups.length = 0;
    }

    /**
     * 生成脆弱性评估网格
     * @param {object} bounds - 地图边界
     * @param {number} cellSide - 网格单元大小(公里)
     * @returns {object} GeoJSON FeatureCollection
     */
    function generateVulnerabilityGrid(bounds, cellSide = 5) {
      const bbox = [
        bounds._sw.lng,
        bounds._sw.lat,
        bounds._ne.lng,
        bounds._ne.lat
      ];
      
      if (typeof turf === 'undefined' || typeof turf.squareGrid !== 'function') {
        console.error('Turf.js未正确加载或缺少squareGrid方法');
        return { type: 'FeatureCollection', features: [] };
      }

      try {
        const grid = turf.squareGrid(bbox, cellSide, { units: 'kilometers', mask: null });
        
        grid.features.forEach((feature, index) => {
          const lat = turf.centroid(feature).geometry.coordinates[1];
          const lng = turf.centroid(feature).geometry.coordinates[0];
          
          // 模拟脆弱性评分(0-1)
          const exposure = Math.abs(Math.sin(lat * 10 + lng * 5)) * 0.3 + 0.3;
          const sensitivity = Math.abs(Math.cos(lng * 8 - lat * 3)) * 0.25 + 0.25;
          const adaptability = 1 - (Math.abs(Math.sin((lat + lng) * 6)) * 0.2 + 0.3);
          
          const vulnerabilityScore = (
            exposure * 0.5 +
            sensitivity * 0.3 +
            (1 - adaptability) * 0.2
          );
          
          feature.properties = {
            id: `grid_${index}`,
            vulnerability_score: Math.min(1, Math.max(0, vulnerabilityScore)),
            exposure: exposure,
            sensitivity: sensitivity,
            adaptability: adaptability,
            year: 2030,
            area_km2: cellSide * cellSide,
            population_estimate: Math.floor(Math.random() * 10000),
            infrastructure_value: Math.floor(Math.random() * 1000000)
          };
        });
        
        return grid;
      } catch (error) {
        console.error('生成脆弱性网格时出错:', error);
        return { type: 'FeatureCollection', features: [] };
      }
    }

    /**
     * 获取脆弱性等级颜色
     * @param {number} score - 脆弱性评分(0-1)
     * @returns {string} 颜色值
     */
    function getVulnerabilityColor(score) {
      if (score < 0.3) return '#4ade80'; // 低风险-绿色
      if (score < 0.6) return '#fbbf24'; // 中风险-黄色
      return '#ef4444'; // 高风险-红色
    }

    /**
     * 格式化面积显示
     * @param {number} area - 面积(平方米)
     * @returns {string} 格式化后的面积字符串
     */
    function formatArea(area) {
      if (area < 10000) {
        return `${area.toFixed(2)} m²`;
      } else if (area < 1000000) {
        return `${(area / 10000).toFixed(2)} 公顷`;
      } else {
        return `${(area / 1000000).toFixed(2)} km²`;
      }
    }

    /**
     * 格式化距离显示
     * @param {number} length - 距离(米)
     * @returns {string} 格式化后的距离字符串
     */
    function formatLength(length) {
      if (length < 1000) {
        return `${length.toFixed(2)} m`;
      } else {
        return `${(length / 1000).toFixed(2)} km`;
      }
    }

    /**
     * 计算线段总长度
     * @param {object} feature - GeoJSON Feature (LineString)
     * @returns {number} 长度(米)
     */
    function calculateLineLength(feature) {
      if (!feature || !turf) return 0;
      try {
        return turf.length(feature, { units: 'meters' });
      } catch (e) {
        return 0;
      }
    }

    /**
     * 计算多边形面积
     * @param {object} feature - GeoJSON Feature (Polygon)
     * @returns {number} 面积(平方米)
     */
    function calculatePolygonArea(feature) {
      if (!feature || !turf) return 0;
      try {
        return turf.area(feature);
      } catch (e) {
        return 0;
      }
    }

    // =========================================================================
    // 地图初始化模块
    // =========================================================================
    
    const map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      center: initialView.center,
      zoom: initialView.zoom,
      pitch: 0,
      bearing: 0,
      antialias: true
    });

    // 添加地图控件
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.addControl(new mapboxgl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    map.addControl(new mapboxgl.FullscreenControl(), 'top-right');
    map.addControl(new mapboxgl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserHeading: true
    }), 'top-right');

    // 初始化绘图工具
    draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {},
      styles: [
        {
          id: 'gl-draw-polygon-fill-inactive',
          type: 'fill',
          filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
          paint: {
            'fill-color': '#3bb2d0',
            'fill-outline-color': '#3bb2d0',
            'fill-opacity': 0.2
          }
        },
        {
          id: 'gl-draw-polygon-fill-active',
          type: 'fill',
          filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'Polygon']],
          paint: {
            'fill-color': '#fbb03b',
            'fill-outline-color': '#fbb03b',
            'fill-opacity': 0.2
          }
        },
        {
          id: 'gl-draw-polygon-stroke-inactive',
          type: 'line',
          filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
          layout: {
            'line-cap': 'round',
            'line-join': 'round'
          },
          paint: {
            'line-color': '#3bb2d0',
            'line-width': 2
          }
        },
        {
          id: 'gl-draw-polygon-stroke-active',
          type: 'line',
          filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'Polygon']],
          layout: {
            'line-cap': 'round',
            'line-join': 'round'
          },
          paint: {
            'line-color': '#fbb03b',
            'line-width': 2
          }
        },
        {
          id: 'gl-draw-line-inactive',
          type: 'line',
          filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'LineString'], ['!=', 'mode', 'static']],
          layout: {
            'line-cap': 'round',
            'line-join': 'round'
          },
          paint: {
            'line-color': '#3bb2d0',
            'line-width': 2
          }
        },
        {
          id: 'gl-draw-line-active',
          type: 'line',
          filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'LineString']],
          layout: {
            'line-cap': 'round',
            'line-join': 'round'
          },
          paint: {
            'line-color': '#fbb03b',
            'line-width': 2
          }
        },
        {
          id: 'gl-draw-point-inactive',
          type: 'circle',
          filter: ['all', ['==', 'active', 'false'], ['==', '$type', 'Point'], ['==', 'meta', 'feature'], ['!=', 'mode', 'static']],
          paint: {
            'circle-radius': 5,
            'circle-color': '#3bb2d0'
          }
        },
        {
          id: 'gl-draw-point-active',
          type: 'circle',
          filter: ['all', ['==', 'active', 'true'], ['==', '$type', 'Point'], ['==', 'meta', 'feature']],
          paint: {
            'circle-radius': 7,
            'circle-color': '#fbb03b'
          }
        },
        {
          id: 'gl-draw-polygon-and-line-vertex-inactive',
          type: 'circle',
          filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point'], ['!=', 'mode', 'static']],
          paint: {
            'circle-radius': 3,
            'circle-color': '#fbb03b'
          }
        }
      ]
    });

    map.addControl(draw, 'top-left');

    // =========================================================================
    // 数据加载与图层管理模块
    // =========================================================================
    
    /**
     * 准备地形数据源
     */
    function prepareTerrainSource() {
      if (!map.getSource('mapbox-dem')) {
        map.addSource('mapbox-dem', {
          type: 'raster-dem',
          url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
          tileSize: 512,
          maxzoom: 14
        });
      }
    }

    /**
     * 加载海岸线数据
     */
    function loadCoastline() {
      fetch('./coastline.geojson')
        .then(response => response.json())
        .then(data => {
          if (!map.getSource('coastline')) {
            map.addSource('coastline', {
              type: 'geojson',
              data: data
            });
            
            map.addLayer({
              id: 'coastline-layer',
              type: 'line',
              source: 'coastline',
              layout: {
                'line-join': 'round',
                'line-cap': 'round'
              },
              paint: {
                'line-color': '#0ea5e9',
                'line-width': 2,
                'line-opacity': coastlineOpacityValue
              }
            });
            
            showStatus('✅ 海岸线数据加载完成');
          }
        })
        .catch(error => {
          console.warn('海岸线数据加载失败:', error);
          showStatus('⚠️ 海岸线数据加载失败', 3000);
        });
    }

    /**
     * 加载脆弱性评估数据
     */
    function loadVulnerability() {
      // 生成模拟脆弱性数据
      const bounds = map.getBounds();
      const vulnerabilityData = generateVulnerabilityGrid(bounds, 5);
      
      if (!map.getSource('vulnerability')) {
        map.addSource('vulnerability', {
          type: 'geojson',
          data: vulnerabilityData
        });
        
        map.addLayer({
          id: 'vulnerability-layer',
          type: 'fill',
          source: 'vulnerability',
          paint: {
            'fill-color': [
              'interpolate',
              ['linear'],
              ['get', 'vulnerability_score'],
              0, '#4ade80',
              0.3, '#fbbf24',
              0.6, '#fb923c',
              1, '#ef4444'
            ],
            'fill-opacity': vulnerabilityOpacityValue
          }
        });
        
        map.addLayer({
          id: 'vulnerability-outline',
          type: 'line',
          source: 'vulnerability',
          paint: {
            'line-color': '#64748b',
            'line-width': 0.5,
            'line-opacity': Math.min(1, vulnerabilityOpacityValue + 0.2)
          }
        });
        
        showStatus('✅ 脆弱性评估数据加载完成');
      }
    }

    /**
     * 加载淹没模拟图层
     */
    function loadInundationLayers() {
      scenarioYears.forEach(year => {
        const sourceId = `inundation-${year}`;
        if (!map.getSource(sourceId)) {
          // 生成模拟淹没数据
          const bounds = map.getBounds();
          const inundationData = generateInundationData(bounds, year);
          
          map.addSource(sourceId, {
            type: 'geojson',
            data: inundationData
          });
          
          map.addLayer({
            id: `inundation-layer-${year}`,
            type: 'fill',
            source: sourceId,
            layout: {
              'visibility': year === 2030 ? 'visible' : 'none'
            },
            paint: {
              'fill-color': '#0ea5e9',
              'fill-opacity': 0.5
            }
          });
        }
      });
    }

    /**
     * 生成淹没模拟数据
     * @param {object} bounds - 地图边界
     * @param {number} year - 年份
     * @returns {object} GeoJSON FeatureCollection
     */
    function generateInundationData(bounds, year) {
      const bbox = [
        bounds._sw.lng,
        bounds._sw.lat,
        bounds._ne.lng,
        bounds._ne.lat
      ];
      
      try {
        const grid = turf.squareGrid(bbox, 3, { units: 'kilometers' });
        
        // 根据年份调整淹没范围
        const yearFactor = (year - 2030) / 70;
        const features = grid.features.filter((feature, index) => {
          const centroid = turf.centroid(feature);
          const lat = centroid.geometry.coordinates[1];
          const lng = centroid.geometry.coordinates[0];
          
          // 模拟海平面上升导致的淹没区域
          const distanceToCoast = Math.abs(Math.sin(lng * 10) * 0.3);
          const elevationFactor = Math.cos(lat * 15) * 0.5 + 0.5;
          
          return (distanceToCoast < 0.2 + yearFactor * 0.3) && (elevationFactor < 0.4 + yearFactor * 0.2);
        });
        
        features.forEach(feature => {
          feature.properties = {
            year: year,
            depth_m: Math.random() * 5 + 0.5,
            scenario: 'SSP5-8.5'
          };
        });
        
        return {
          type: 'FeatureCollection',
          features: features
        };
      } catch (error) {
        console.error('生成淹没数据时出错:', error);
        return { type: 'FeatureCollection', features: [] };
      }
    }

    /**
     * 显示指定年份的淹没图层
     * @param {string} year - 年份
     * @param {boolean} announce - 是否显示通知
     */
    function showInundationYear(year, announce = true) {
      scenarioYears.forEach(y => {
        const layerId = `inundation-layer-${y}`;
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(
            layerId,
            'visibility',
            y === parseInt(year) ? 'visible' : 'none'
          );
        }
      });
      
      activeInundationYear = year;
      
      if (announce) {
        showStatus(`🌊 已切换到 ${year} 年情景`);
      }
    }

    // =========================================================================
    // 事件处理模块
    // =========================================================================
    
    /**
     * 量测工具相关变量
     */
    let measurementMode = null;
    const measurementControl = {
      activeMode: null,
      setActiveMode(mode) {
        this.activeMode = mode;
      }
    };

    /**
     * 更新量测信息显示
     */
    function updateMeasurements() {
      const data = draw.getAll();
      if (!data.features.length || !measurementInfo) return;
      
      const feature = data.features[data.features.length - 1];
      let html = '';
      
      if (measurementMode === 'distance' && feature.geometry.type === 'LineString') {
        const length = calculateLineLength(feature);
        html = `<div><i class="fa-solid fa-ruler"></i> <strong>距离:</strong> ${formatLength(length)}</div>`;
      } else if (measurementMode === 'area' && feature.geometry.type === 'Polygon') {
        const area = calculatePolygonArea(feature);
        const perimeter = calculateLineLength(turf.polygonToLine(feature));
        html = `
          <div><i class="fa-solid fa-draw-polygon"></i> <strong>面积:</strong> ${formatArea(area)}</div>
          <div style="margin-top: 4px;"><i class="fa-solid fa-ruler"></i> <strong>周长:</strong> ${formatLength(perimeter)}</div>
        `;
      }
      
      if (html) {
        measurementInfo.innerHTML = html;
        measurementInfo.classList.add('visible');
        measurementInfo.style.display = 'flex';
      }
    }

    /**
     * 地图工具栏事件处理
     */
    if (mapToolbar) {
      mapToolbar.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        
        const action = button.dataset.action;
        
        // 重置其他按钮状态
        if (!['scale-lock', 'scenario', 'toggle-3d'].includes(action)) {
          mapToolbar.querySelectorAll('button').forEach(btn => {
            if (btn !== button && !['scale-lock', 'scenario', 'toggle-3d'].includes(btn.dataset.action)) {
              btn.classList.remove('active');
            }
          });
        }
        
        switch (action) {
          case 'home': {
            map.flyTo({
              center: initialView.center,
              zoom: initialView.zoom,
              pitch: 0,
              bearing: 0,
              essential: true
            });
            showStatus('🏠 已返回初始视图');
            break;
          }
          
          case 'scale-lock': {
            scaleLocked = !scaleLocked;
            button.classList.toggle('active', scaleLocked);
            const icon = button.querySelector('i');
            if (icon) {
              icon.className = scaleLocked ? 
                (button.dataset.iconActive || 'fa-solid fa-lock') : 
                (button.dataset.iconInactive || 'fa-solid fa-lock-open');
            }
            
            if (scaleLocked) {
              map.scrollZoom.disable();
              map.touchZoomRotate.disable();
              showStatus('🔒 比例尺已锁定');
            } else {
              map.scrollZoom.enable();
              map.touchZoomRotate.enable();
              showStatus('🔓 比例尺已解锁');
            }
            break;
          }
          
          case 'query': {
            const isActive = button.classList.toggle('active');
            setQueryMode(isActive);
            break;
          }
          
          case 'measure-distance': {
            const isActive = !button.classList.contains('active');
            button.classList.toggle('active', isActive);
            
            if (isActive) {
              measurementMode = 'distance';
              measurementControl.setActiveMode('distance');
              draw.changeMode('draw_line_string');
              showStatus('📏 距离量测模式已激活');
            } else {
              measurementMode = null;
              measurementControl.setActiveMode(null);
              draw.changeMode('simple_select');
              if (measurementInfo) {
                measurementInfo.classList.remove('visible');
                measurementInfo.style.display = 'none';
              }
            }
            break;
          }
          
          case 'measure-area': {
            const isActive = !button.classList.contains('active');
            button.classList.toggle('active', isActive);
            
            if (isActive) {
              measurementMode = 'area';
              measurementControl.setActiveMode('area');
              draw.changeMode('draw_polygon');
              showStatus('📐 面积量测模式已激活');
            } else {
              measurementMode = null;
              measurementControl.setActiveMode(null);
              draw.changeMode('simple_select');
              if (measurementInfo) {
                measurementInfo.classList.remove('visible');
                measurementInfo.style.display = 'none';
              }
            }
            break;
          }
          
          case 'scenario': {
            const isActive = !button.classList.contains('active');
            button.classList.toggle('active', isActive);
            
            if (timelinePanel) {
              timelinePanel.classList.toggle('hidden', !isActive);
            }
            if (timelineSlider) {
              timelineSlider.disabled = !isActive;
            }
            
            const icon = button.querySelector('i');
            if (icon && button.dataset.iconActive && button.dataset.iconInactive) {
              icon.className = isActive ? button.dataset.iconActive : button.dataset.iconInactive;
            }
            
            if (isActive) {
              showStatus('▶️ 情景预测已启动');
            } else {
              showStatus('⏹️ 情景预测已停止');
            }
            break;
          }
          
          case 'toggle-3d': {
            const is3D = map.getPitch() > 0;
            
            if (is3D) {
              map.easeTo({ pitch: 0, bearing: 0, duration: 1000 });
              map.setTerrain(null);
              button.classList.remove('active');
              showStatus('🗺️ 已切换到2D模式');
            } else {
              map.easeTo({ pitch: 60, duration: 1000 });
              map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 });
              button.classList.add('active');
              showStatus('🏔️ 已切换到3D模式');
            }
            break;
          }
          
          case 'guide': {
            if (infoSidebar) {
              const isVisible = !infoSidebar.classList.contains('hidden');
              infoSidebar.classList.toggle('hidden', isVisible);
              button.classList.toggle('active', !isVisible);
              showStatus(isVisible ? '📕 操作指南已关闭' : '📖 操作指南已打开');
            }
            break;
          }
          
          case 'screenshot': {
            map.once('render', () => {
              try {
                const canvas = map.getCanvas();
                const link = document.createElement('a');
                link.download = `shorevision_screenshot_${Date.now()}.png`;
                link.href = canvas.toDataURL();
                link.click();
                showStatus('📸 截图已保存');
              } catch (error) {
                console.error('截图失败:', error);
                showStatus('❌ 截图失败', 3000);
              }
            });
            map.triggerRepaint();
            break;
          }
          
          case 'clear': {
            draw.deleteAll();
            measurementMode = null;
            measurementControl.setActiveMode(null);
            if (measurementInfo) {
              measurementInfo.classList.remove('visible');
              measurementInfo.style.display = 'none';
            }
            if (mapToolbar) {
              const distBtn = mapToolbar.querySelector('[data-action="measure-distance"]');
              const areaBtn = mapToolbar.querySelector('[data-action="measure-area"]');
              if (distBtn) distBtn.classList.remove('active');
              if (areaBtn) areaBtn.classList.remove('active');
            }
            setQueryMode(false);
            closeAllPopups();
            showStatus('🧹 已清除量测与查询结果');
            break;
          }
        }
      });
    }

    /**
     * 设置查询模式
     * @param {boolean} active - 是否激活查询模式
     */
    function setQueryMode(active) {
      if (!active && queryHandlerAttached) {
        map.off('click', handleMapQuery);
        queryHandlerAttached = false;
        map.getCanvas().style.cursor = '';
        closeAllPopups();
      } else if (active && !queryHandlerAttached) {
        map.on('click', handleMapQuery);
        queryHandlerAttached = true;
        map.getCanvas().style.cursor = 'crosshair';
        showStatus('🎯 查询模式已激活，点击地图查询要素');
      }
    }

    /**
     * 处理地图查询点击
     * @param {object} e - 地图点击事件
     */
    function handleMapQuery(e) {
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['vulnerability-layer', 'inundation-layer-2030', 'inundation-layer-2050', 
                 'inundation-layer-2080', 'inundation-layer-2100', 'coastline-layer']
      });
      
      if (!features.length) {
        showStatus('ℹ️ 此处无要素数据');
        return;
      }
      
      const feature = features[0];
      let html = '<div style="font-family: sans-serif; font-size: 13px;">';
      
      if (feature.layer.id === 'vulnerability-layer') {
        const props = feature.properties;
        html += `
          <strong style="color: #1e40af;">脆弱性评估数据</strong><br>
          <hr style="margin: 6px 0; border: none; border-top: 1px solid #e5e7eb;">
          <strong>评分:</strong> ${(props.vulnerability_score * 100).toFixed(1)}%<br>
          <strong>暴露度:</strong> ${(props.exposure * 100).toFixed(1)}%<br>
          <strong>敏感性:</strong> ${(props.sensitivity * 100).toFixed(1)}%<br>
          <strong>适应能力:</strong> ${(props.adaptability * 100).toFixed(1)}%<br>
          <strong>面积:</strong> ${props.area_km2.toFixed(2)} km²<br>
          <strong>人口估算:</strong> ${props.population_estimate.toLocaleString()} 人<br>
          <strong>基础设施价值:</strong> ${(props.infrastructure_value / 10000).toFixed(0)} 万元
        `;
      } else if (feature.layer.id.startsWith('inundation-layer')) {
        const props = feature.properties;
        html += `
          <strong style="color: #0ea5e9;">淹没模拟数据</strong><br>
          <hr style="margin: 6px 0; border: none; border-top: 1px solid #e5e7eb;">
          <strong>年份:</strong> ${props.year}<br>
          <strong>水深:</strong> ${props.depth_m.toFixed(2)} m<br>
          <strong>情景:</strong> ${props.scenario}
        `;
      } else if (feature.layer.id === 'coastline-layer') {
        html += `
          <strong style="color: #0ea5e9;">海岸线要素</strong><br>
          <hr style="margin: 6px 0; border: none; border-top: 1px solid #e5e7eb;">
          <strong>类型:</strong> 自然海岸线<br>
          <strong>来源:</strong> 遥感影像解译
        `;
      }
      
      html += '</div>';
      
      const popup = new mapboxgl.Popup({
        closeButton: true,
        closeOnClick: true,
        maxWidth: '300px'
      })
        .setLngLat(e.lngLat)
        .setHTML(html)
        .addTo(map);
      
      activePopups.push(popup);
      
      popup.on('close', () => {
        const index = activePopups.indexOf(popup);
        if (index > -1) activePopups.splice(index, 1);
      });
    }

    // 绘图事件监听
    map.on('draw.create', updateMeasurements);
    map.on('draw.update', updateMeasurements);
    map.on('draw.delete', () => {
      if (measurementInfo) {
        measurementInfo.classList.remove('visible');
        measurementInfo.style.display = 'none';
      }
      if (measurementMode) {
        showStatus('🧹 已清空测量图形');
      }
    });




