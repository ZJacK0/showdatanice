// 全局变量
let currentData = null;
let currentChart = null; // ECharts实例
let currentStep = 1;
let currentTheme = 'light';

// 应用状态管理
class AppState {
    constructor() {
        this.data = null;
        this.columns = [];
        this.chartConfig = {
            type: 'bar',
            title: '',
            xAxis: '',
            yAxis: '',
            dataField: '',
            labelField: '',
            aggregationType: 'none',
            colorScheme: 'default',
            primaryColor: '#0d6efd'
        };
        this.templates = this.loadTemplates();
        this.currentLayoutPreview = null; // 当前布局预览状态
        this.multiChartMode = false; // 多图表模式
        this.currentCharts = []; // 当前布局中的图表列表
        this.layoutConfig = {
            width: 1200,
            height: 800,
            chartCount: 1,
            charts: []
        };
    }

    setData(data) {
        this.data = data;
        this.columns = data && data.length > 0 ? Object.keys(data[0]) : [];
    }

    setChartConfig(config) {
        this.chartConfig = { ...this.chartConfig, ...config };
    }

    saveTemplate(name, description, layoutConfig = null) {
        const template = {
            id: Date.now(),
            name,
            description,
            config: { ...this.chartConfig },
            layout: layoutConfig || {
                width: 600,
                height: 400,
                position: { x: 0, y: 0 },
                grid: { enabled: true, size: 20 }
            },
            charts: [{
                id: 1,
                config: { ...this.chartConfig },
                position: { x: 0, y: 0 },
                size: { width: 600, height: 400 },
                title: this.chartConfig.title || '图表 1'
            }],
            metadata: {
                chartCount: 1,
                categories: [this.chartConfig.type],
                version: '2.0',
                features: ['layout', 'multiChart', 'preview']
            },
            createdAt: new Date().toISOString(),
            lastModified: new Date().toISOString()
        };
        this.templates.push(template);
        this.saveTemplates();
        return template;
    }

    deleteTemplate(id) {
        this.templates = this.templates.filter(t => t.id !== id);
        this.saveTemplates();
    }

    loadTemplates() {
        try {
            const saved = localStorage.getItem('datasuit_templates');
            return saved ? JSON.parse(saved) : [];
        } catch (error) {
            console.error('加载模板失败:', error);
            return [];
        }
    }

    saveTemplates() {
        try {
            localStorage.setItem('datasuit_templates', JSON.stringify(this.templates));
        } catch (error) {
            console.error('保存模板失败:', error);
        }
    }

    clearTemplates() {
        this.templates = [];
        this.saveTemplates();
    }

    // 导出模板为JSON文件
    exportTemplates() {
        const exportData = {
            version: '2.0',
            exportDate: new Date().toISOString(),
            templates: this.templates
        };
        return JSON.stringify(exportData, null, 2);
    }

    // 从JSON数据导入模板
    importTemplates(jsonData) {
        try {
            const importData = JSON.parse(jsonData);
            if (!importData.templates || !Array.isArray(importData.templates)) {
                throw new Error('无效的模板文件格式');
            }
            
            // 更新模板ID以避免冲突
            const newTemplates = importData.templates.map(template => ({
                ...template,
                id: Date.now() + Math.random(),
                lastModified: new Date().toISOString()
            }));

            this.templates = [...this.templates, ...newTemplates];
            this.saveTemplates();
            return newTemplates.length;
        } catch (error) {
            throw new Error('导入模板失败: ' + error.message);
        }
    }

    // 更新现有模板
    updateTemplate(id, updates) {
        const templateIndex = this.templates.findIndex(t => t.id === id);
        if (templateIndex === -1) {
            throw new Error('模板不存在');
        }
        
        this.templates[templateIndex] = {
            ...this.templates[templateIndex],
            ...updates,
            lastModified: new Date().toISOString()
        };
        this.saveTemplates();
        return this.templates[templateIndex];
    }

    // 复制模板
    duplicateTemplate(id) {
        const template = this.templates.find(t => t.id === id);
        if (!template) {
            throw new Error('模板不存在');
        }

        const duplicatedTemplate = {
            ...template,
            id: Date.now(),
            name: template.name + ' (副本)',
            createdAt: new Date().toISOString(),
            lastModified: new Date().toISOString()
        };

        this.templates.push(duplicatedTemplate);
        this.saveTemplates();
        return duplicatedTemplate;
    }
}

// 初始化应用状态
const appState = new AppState();

// DOM 加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

// 初始化应用
function initializeApp() {
    initializeTheme();
    initializeFileUpload();
    initializeStepNavigation();
    
    // 延迟初始化布局设计和模板管理，确保DOM完全加载
    setTimeout(() => {
        initializeLayoutDesign();
        initializeChartConfig();
        initializeTemplates();
        initializeStep4(); // 添加第四步初始化
    }, 100);
    
    updateStepVisibility();
}

// 主题系统
function initializeTheme() {
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');
    
    // 加载保存的主题
    const savedTheme = localStorage.getItem('datasuit_theme') || 'light';
    currentTheme = savedTheme;
    applyTheme(currentTheme);
    
    themeToggle.addEventListener('click', toggleTheme);
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);
    localStorage.setItem('datasuit_theme', currentTheme);
}

function applyTheme(theme) {
    const themeIcon = document.getElementById('themeIcon');
    if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeIcon.className = 'bi bi-moon-fill';
    } else {
        document.documentElement.removeAttribute('data-theme');
        themeIcon.className = 'bi bi-sun-fill';
    }
}

// 文件上传系统
function initializeFileUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    
    // 拖放事件
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    uploadArea.addEventListener('click', () => fileInput.click());
    
    // 文件选择事件
    fileInput.addEventListener('change', handleFileSelect);
}

function handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

// 文件处理
function processFile(file) {
    // 文件大小限制 (50MB)
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
        showErrorMessage('文件大小超出限制，最大支持50MB');
        return;
    }
    
    showFileInfo(file);
    showLoadingState('正在处理文件...');
    
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const reader = new FileReader();
    
    reader.onload = function(e) {
        try {
            let data;
            
            switch (fileExtension) {
                case 'csv':
                    data = parseCSV(e.target.result);
                    break;
                case 'xlsx':
                case 'xls':
                    data = parseExcel(e.target.result);
                    break;
                case 'json':
                    data = parseJSON(e.target.result);
                    break;
                default:
                    throw new Error('不支持的文件格式：' + fileExtension);
            }
            
            // 数据验证
            validateData(data);
            
            appState.setData(data);
            displayDataPreview(data);
            updateChartConfigOptions();
            enableNextStep();
            hideLoadingState();
            showSuccessMessage(`文件上传成功！共 ${data.length} 行数据`);
            
        } catch (error) {
            console.error('文件处理错误:', error);
            hideLoadingState();
            showErrorMessage('文件处理失败: ' + error.message);
            resetFileUpload();
        }
    };
    
    reader.onerror = function() {
        hideLoadingState();
        showErrorMessage('文件读取失败，请检查文件是否损坏');
        resetFileUpload();
    };
    
    if (fileExtension === 'xlsx' || fileExtension === 'xls') {
        reader.readAsArrayBuffer(file);
    } else {
        reader.readAsText(file);
    }
}

function validateData(data) {
    if (!Array.isArray(data)) {
        throw new Error('数据格式错误：必须是数组格式');
    }
    
    if (data.length === 0) {
        throw new Error('文件为空或没有有效数据');
    }
    
    if (data.length > 10000) {
        throw new Error('数据量过大，最多支持10000行数据');
    }
    
    // 检查数据结构
    const firstRow = data[0];
    if (!firstRow || typeof firstRow !== 'object') {
        throw new Error('数据格式错误：每行数据必须是对象格式');
    }
    
    const columns = Object.keys(firstRow);
    if (columns.length === 0) {
        throw new Error('没有找到有效的列');
    }
    
    if (columns.length > 50) {
        throw new Error('列数过多，最多支持50列');
    }
    
    // 检查列名
    const invalidColumns = columns.filter(col => !col || col.trim() === '');
    if (invalidColumns.length > 0) {
        throw new Error('存在空的列名');
    }
}

function showLoadingState(message) {
    const uploadArea = document.getElementById('uploadArea');
    uploadArea.innerHTML = `
        <div class="upload-content">
            <div class="loading"></div>
            <h6 class="mt-3">${message}</h6>
        </div>
    `;
}

function hideLoadingState() {
    const uploadArea = document.getElementById('uploadArea');
    uploadArea.innerHTML = `
        <div class="upload-content">
            <i class="bi bi-cloud-upload upload-icon"></i>
            <h6>拖放文件到此处或点击选择</h6>
            <p class="text-muted">支持 CSV、Excel(XLSX/XLS)、JSON 格式</p>
            <input type="file" id="fileInput" accept=".csv,.xlsx,.xls,.json" style="display: none;">
            <button class="btn btn-outline-primary" onclick="document.getElementById('fileInput').click()">
                <i class="bi bi-folder2-open"></i>
                选择文件
            </button>
        </div>
    `;
    
    // 重新绑定事件
    const fileInput = document.getElementById('fileInput');
    fileInput.addEventListener('change', handleFileSelect);
}

function resetFileUpload() {
    hideLoadingState();
    document.getElementById('uploadInfo').style.display = 'none';
    document.getElementById('dataPreview').innerHTML = `
        <div class="data-preview-empty">
            <div class="text-center text-muted">
                <i class="bi bi-table display-4"></i>
                <p class="mt-2">请先上传数据文件</p>
            </div>
        </div>
    `;
}

// 显示文件信息
function showFileInfo(file) {
    const uploadInfo = document.getElementById('uploadInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    
    fileName.textContent = file.name;
    fileSize.textContent = `大小: ${formatFileSize(file.size)}`;
    uploadInfo.style.display = 'block';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 数据解析函数
function parseCSV(content) {
    const result = Papa.parse(content, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true
    });
    
    if (result.errors.length > 0) {
        throw new Error('CSV解析错误: ' + result.errors[0].message);
    }
    
    return result.data;
}

function parseExcel(arrayBuffer) {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    return XLSX.utils.sheet_to_json(worksheet);
}

function parseJSON(content) {
    const data = JSON.parse(content);
    
    // 确保是数组格式
    if (!Array.isArray(data)) {
        throw new Error('JSON数据必须是数组格式');
    }
    
    // 确保每个元素都是对象
    if (data.length > 0 && typeof data[0] !== 'object') {
        throw new Error('JSON数组中的元素必须是对象');
    }
    
    return data;
}

// 数据预览
function displayDataPreview(data) {
    const previewContainer = document.getElementById('dataPreview');
    
    if (!data || data.length === 0) {
        previewContainer.innerHTML = '<div class="no-data"><i class="bi bi-table"></i><p>没有数据可显示</p></div>';
        return;
    }
    
    try {
        // 限制显示行数和列数以提高性能
        const maxRows = 20;
        const maxCols = 10;
        const displayData = data.slice(0, maxRows);
        const allColumns = Object.keys(data[0]);
        const columns = allColumns.slice(0, maxCols);
        
        let html = `
            <div class="data-preview-table">
                <table class="table table-striped table-hover">
                    <thead>
                        <tr>
                            ${columns.map(col => `<th title="${escapeHtml(col)}">${escapeHtml(truncateText(col, 15))}</th>`).join('')}
                            ${allColumns.length > maxCols ? '<th>...</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${displayData.map(row => `
                            <tr>
                                ${columns.map(col => `<td title="${escapeHtml(String(row[col] || ''))}">${escapeHtml(truncateText(String(row[col] || ''), 20))}</td>`).join('')}
                                ${allColumns.length > maxCols ? '<td>...</td>' : ''}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        // 添加数据统计信息
        const stats = getDataStats(data);
        html += `
            <div class="data-stats mt-3">
                <div class="row text-center">
                    <div class="col">
                        <small class="text-muted">
                            <i class="bi bi-table"></i>
                            ${data.length} 行 × ${allColumns.length} 列
                        </small>
                    </div>
                    <div class="col">
                        <small class="text-muted">
                            <i class="bi bi-123"></i>
                            ${stats.numericColumns} 个数值列
                        </small>
                    </div>
                    <div class="col">
                        <small class="text-muted">
                            <i class="bi bi-file-text"></i>
                            ${stats.textColumns} 个文本列
                        </small>
                    </div>
                </div>
            </div>
        `;
        
        if (data.length > maxRows || allColumns.length > maxCols) {
            html += `<div class="mt-2 text-muted text-center">
                <small>
                    ${data.length > maxRows ? `显示前 ${maxRows} 行` : `显示 ${displayData.length} 行`}
                    ${allColumns.length > maxCols ? `，前 ${maxCols} 列` : ''}
                    ${data.length > maxRows || allColumns.length > maxCols ? `（共 ${data.length} 行 × ${allColumns.length} 列）` : ''}
                </small>
            </div>`;
        }
        
        previewContainer.innerHTML = html;
        
    } catch (error) {
        console.error('数据预览错误:', error);
        previewContainer.innerHTML = '<div class="error-state"><i class="bi bi-exclamation-triangle"></i><p>数据预览失败</p></div>';
    }
}

function getDataStats(data) {
    if (!data || data.length === 0) return { numericColumns: 0, textColumns: 0 };
    
    const columns = Object.keys(data[0]);
    let numericColumns = 0;
    let textColumns = 0;
    
    columns.forEach(col => {
        // 检查前几行数据来判断列类型
        const sampleValues = data.slice(0, Math.min(5, data.length))
            .map(row => row[col])
            .filter(val => val !== null && val !== undefined && val !== '');
            
        if (sampleValues.length > 0) {
            const numericCount = sampleValues.filter(val => !isNaN(parseFloat(val))).length;
            if (numericCount / sampleValues.length > 0.5) {
                numericColumns++;
            } else {
                textColumns++;
            }
        } else {
            textColumns++;
        }
    });
    
    return { numericColumns, textColumns };
}

function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
}

// 步骤导航
function initializeStepNavigation() {
    const prevBtn = document.getElementById('prevStep');
    const nextBtn = document.getElementById('nextStep');
    const steps = document.querySelectorAll('.step');
    
    prevBtn.addEventListener('click', goToPreviousStep);
    nextBtn.addEventListener('click', goToNextStep);
    
    // 步骤点击导航
    steps.forEach((step, index) => {
        step.addEventListener('click', () => {
            if (index + 1 <= currentStep || isStepAccessible(index + 1)) {
                goToStep(index + 1);
            }
        });
    });
}

function goToStep(step) {
    if (step < 1 || step > 4) return;
    
    // 隐藏当前步骤
    document.getElementById(`step${currentStep}`).style.display = 'none';
    
    // 更新当前步骤
    currentStep = step;
    
    // 显示新步骤
    document.getElementById(`step${currentStep}`).style.display = 'block';
    
    // 根据步骤执行特定初始化
    if (step === 2) {
        initializeLayoutDesign();
        // 启用键盘快捷键
        initializeKeyboardShortcuts();
    } else {
        // 禁用键盘快捷键
        document.removeEventListener('keydown', handleKeyboardShortcuts);
        
        if (step === 3) {
            // 初始化第三步图表配置
            updateChartConfigOptions();
            updateChartSelector();
        } else if (step === 4) {
            // 初始化第四步功能
            if (typeof initializeStep4 === 'function') {
                initializeStep4();
            }
        }
    }
    
    // 更新步骤状态
    updateStepVisibility();
    updateStepIndicators();
}

function goToPreviousStep() {
    if (currentStep > 1) {
        goToStep(currentStep - 1);
    }
}

function goToNextStep() {
    if (currentStep < 4 && isStepAccessible(currentStep + 1)) {
        goToStep(currentStep + 1);
    }
}

function isStepAccessible(step) {
    switch (step) {
        case 1:
            return true;
        case 2:
            return appState.data && appState.data.length > 0;
        case 3:
            return appState.layoutConfig && appState.layoutConfig.charts && appState.layoutConfig.charts.length > 0;
        case 4:
            return appState.layoutConfig && appState.layoutConfig.charts && 
                   appState.layoutConfig.charts.some(chart => chart.configured === true);
        default:
            return false;
    }
}

function updateStepVisibility() {
    const prevBtn = document.getElementById('prevStep');
    const nextBtn = document.getElementById('nextStep');
    
    // 上一步按钮
    prevBtn.style.display = currentStep > 1 ? 'block' : 'none';
    
    // 下一步按钮
    if (currentStep < 4) {
        nextBtn.style.display = 'block';
        nextBtn.disabled = !isStepAccessible(currentStep + 1);
    } else {
        nextBtn.style.display = 'none';
    }
}

function updateStepIndicators() {
    const steps = document.querySelectorAll('.step');
    
    steps.forEach((step, index) => {
        const stepNumber = index + 1;
        step.classList.remove('active', 'completed');
        
        if (stepNumber === currentStep) {
            step.classList.add('active');
        } else if (stepNumber < currentStep) {
            step.classList.add('completed');
        }
    });
}

function enableNextStep() {
    updateStepVisibility();
}

// 图表配置
function initializeChartConfig() {
    const chartType = document.getElementById('chartType');
    const chartTitle = document.getElementById('chartTitle');
    const xAxis = document.getElementById('xAxis');
    const yAxis = document.getElementById('yAxis');
    const dataField = document.getElementById('dataField');
    const labelField = document.getElementById('labelField');
    const aggregationType = document.getElementById('aggregationType');
    const generateBtn = document.getElementById('generateChart');
    const colorSchemes = document.querySelectorAll('input[name="colorScheme"]');
    const primaryColor = document.getElementById('primaryColor');
    
    chartType.addEventListener('change', handleChartTypeChange);
    chartTitle.addEventListener('input', updateChartConfig);
    xAxis.addEventListener('change', updateChartConfig);
    yAxis.addEventListener('change', updateChartConfig);
    dataField.addEventListener('change', updateChartConfig);
    labelField.addEventListener('change', updateChartConfig);
    aggregationType.addEventListener('change', updateChartConfig);
    primaryColor.addEventListener('change', updateChartConfig);
    
    colorSchemes.forEach(radio => {
        radio.addEventListener('change', handleColorSchemeChange);
    });
    
    generateBtn.addEventListener('click', generateChart);
    
    // 初始化颜色方案显示
    handleColorSchemeChange();
}

function handleChartTypeChange() {
    const chartType = document.getElementById('chartType').value;
    const xAxisGroup = document.getElementById('xAxisGroup');
    const yAxisGroup = document.getElementById('yAxisGroup');
    const dataFieldGroup = document.getElementById('dataFieldGroup');
    const labelFieldGroup = document.getElementById('labelFieldGroup');
    const aggregationGroup = document.getElementById('aggregationGroup');
    
    // 根据图表类型显示/隐藏配置项
    if (['pie', 'doughnut', 'polarArea'].includes(chartType)) {
        xAxisGroup.style.display = 'none';
        yAxisGroup.style.display = 'none';
        dataFieldGroup.style.display = 'block';
        labelFieldGroup.style.display = 'block';
        aggregationGroup.style.display = 'block';
    } else {
        xAxisGroup.style.display = 'block';
        yAxisGroup.style.display = 'block';
        dataFieldGroup.style.display = 'none';
        labelFieldGroup.style.display = 'none';
        aggregationGroup.style.display = 'block';
    }
    
    updateChartConfig();
}

function handleColorSchemeChange() {
    const selectedScheme = document.querySelector('input[name="colorScheme"]:checked');
    const customColorPicker = document.getElementById('customColorPicker');
    
    if (!selectedScheme) {
        console.error('没有选中的颜色方案');
        return;
    }
    
    console.log('颜色方案变更:', selectedScheme.value); // 调试信息
    
    if (selectedScheme.value === 'custom') {
        customColorPicker.style.display = 'block';
    } else {
        customColorPicker.style.display = 'none';
    }
    
    updateChartConfig();
}

function updateChartConfig() {
    const config = {
        type: document.getElementById('chartType').value,
        title: document.getElementById('chartTitle').value,
        xAxis: document.getElementById('xAxis').value,
        yAxis: document.getElementById('yAxis').value,
        dataField: document.getElementById('dataField').value,
        labelField: document.getElementById('labelField').value,
        aggregationType: document.getElementById('aggregationType').value,
        colorScheme: document.querySelector('input[name="colorScheme"]:checked').value,
        primaryColor: document.getElementById('primaryColor').value
    };
    
    console.log('更新图表配置:', config); // 调试信息
    appState.setChartConfig(config);
}

function updateChartConfigOptions() {
    const xAxis = document.getElementById('xAxis');
    const yAxis = document.getElementById('yAxis');
    const dataField = document.getElementById('dataField');
    const labelField = document.getElementById('labelField');
    
    // 清空现有选项
    [xAxis, yAxis, dataField, labelField].forEach(select => {
        select.innerHTML = '<option value="">请选择字段</option>';
    });
    
    // 添加列选项
    appState.columns.forEach(column => {
        const option = new Option(column, column);
        xAxis.add(option.cloneNode(true));
        yAxis.add(option.cloneNode(true));
        dataField.add(option.cloneNode(true));
        labelField.add(option.cloneNode(true));
    });
    
    // 初始化图表类型配置
    handleChartTypeChange();
}

// 工具函数
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showSuccessMessage(message) {
    showMessage(message, 'success');
}

function showErrorMessage(message) {
    showMessage(message, 'danger');
}

function showInfoMessage(message) {
    showMessage(message, 'info');
}

function showMessage(message, type = 'info') {
    // 创建提示元素
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(alert);
    
    // 自动移除
    setTimeout(() => {
        if (alert.parentNode) {
            alert.parentNode.removeChild(alert);
        }
    }, 5000);
}

// 图表生成
function generateChart() {
    if (!appState.data || appState.data.length === 0) {
        showErrorMessage('请先上传数据文件');
        return;
    }
    
    const config = appState.chartConfig;
    console.log('生成图表配置:', config); // 调试信息
    
    // 验证配置
    if (!validateChartConfig(config)) {
        return;
    }
    
    // 保存配置到当前选中的图表
    const currentIndex = getCurrentChartIndex();
    if (appState.layoutConfig && appState.layoutConfig.charts && appState.layoutConfig.charts[currentIndex]) {
        appState.layoutConfig.charts[currentIndex].config = { ...config };
        console.log(`配置已保存到图表 ${currentIndex}:`, appState.layoutConfig.charts[currentIndex].config);
        
        // 更新图表标题
        if (config.title) {
            appState.layoutConfig.charts[currentIndex].title = config.title;
        }
        
        // 更新图表选择器显示
        updateChartSelector();
    }
    
    try {
        console.log('开始生成图表, 配置:', config);
        if (config.type === 'table') {
            console.log('渲染表格');
            renderTable(config);
        } else {
            console.log('渲染图表');
            const chartData = prepareChartData(config);
            console.log('图表数据:', chartData); // 调试信息
            renderChart(chartData, config);
        }
        
        // 标记当前图表为已配置
        const currentChartIndex = getCurrentChartIndex();
        if (appState.layoutConfig && appState.layoutConfig.charts && 
            currentChartIndex >= 0 && currentChartIndex < appState.layoutConfig.charts.length) {
            appState.layoutConfig.charts[currentChartIndex].configured = true;
            appState.layoutConfig.charts[currentChartIndex].config = { ...config };
        }
        
        // 更新模板预览框
        updateTemplatePreviewBox();
        
        // 更新实时预览（如果在模板管理步骤）
        if (currentStep >= 4) {
            updateLayoutPreview();
        }
        
        // 添加快速预览按钮
        addQuickPreviewButton();
        
        // 显示模板预览提示
        showTemplatePreviewHint();
        
        enableNextStep();
        showSuccessMessage('图表生成成功！');
    } catch (error) {
        console.error('图表生成错误:', error);
        console.error('错误堆栈:', error.stack);
        showErrorMessage('图表生成失败: ' + error.message);
    }
}

function validateChartConfig(config) {
    if (!config.type) {
        showErrorMessage('请选择图表类型');
        return false;
    }
    
    // 表格类型不需要特定字段验证
    if (config.type === 'table') {
        return true;
    }
    
    if (['pie', 'doughnut', 'polarArea'].includes(config.type)) {
        if (!config.dataField || !config.labelField) {
            showErrorMessage('请选择数据字段和标签字段');
            return false;
        }
    } else if (config.type === 'radar') {
        if (!config.dataField) {
            showErrorMessage('请选择数据字段');
            return false;
        }
    } else {
        // 条形图、柱状图、折线图等需要X轴和Y轴
        if (!config.xAxis || !config.yAxis) {
            showErrorMessage('请选择X轴和Y轴字段');
            return false;
        }
    }
    
    return true;
}

function prepareChartData(config) {
    const data = appState.data;
    const type = config.type;
    
    if (['pie', 'doughnut', 'polarArea'].includes(type)) {
        return preparePieChartData(data, config);
    } else if (type === 'radar') {
        return prepareRadarChartData(data, config);
    } else if (['multiLine', 'area'].includes(type)) {
        return prepareMultiSeriesData(data, config);
    } else {
        return prepareAxisChartData(data, config);
    }
}

function preparePieChartData(data, config) {
    let processedData = data;
    
    // 如果需要聚合数据
    if (config.aggregationType !== 'none') {
        processedData = aggregateData(data, config.labelField, config.dataField, config.aggregationType);
    }
    
    const labels = [];
    const values = [];
    
    processedData.forEach(row => {
        const label = String(row[config.labelField] || '');
        const value = parseFloat(row[config.dataField]) || 0;
        
        if (label && !isNaN(value)) {
            labels.push(label);
            values.push(value);
        }
    });
    
    const backgroundColor = generateColorsByScheme(config.colorScheme, config.primaryColor, labels.length);
    
    return {
        labels: labels,
        datasets: [{
            data: values,
            backgroundColor: backgroundColor,
            borderColor: backgroundColor.map(color => color.replace('0.8', '1')),
            borderWidth: 2
        }]
    };
}

function prepareRadarChartData(data, config) {
    // 对于雷达图，使用所有数值列作为维度
    const numericColumns = appState.columns.filter(col => {
        return data.some(row => !isNaN(parseFloat(row[col])));
    });
    
    if (numericColumns.length < 3) {
        throw new Error('雷达图需要至少3个数值字段');
    }
    
    const labels = numericColumns;
    const datasets = [];
    const colors = generateColorsByScheme(config.colorScheme, config.primaryColor, Math.min(5, data.length));
    
    // 取前5行数据作为不同的雷达
    const maxRows = Math.min(5, data.length);
    for (let i = 0; i < maxRows; i++) {
        const row = data[i];
        const values = numericColumns.map(col => parseFloat(row[col]) || 0);
        const color = colors[i];
        
        datasets.push({
            label: `数据 ${i + 1}`,
            data: values,
            backgroundColor: color.replace('1)', '0.2)'),
            borderColor: color,
            borderWidth: 2,
            pointBackgroundColor: color,
            pointBorderColor: '#fff',
            pointBorderWidth: 2
        });
    }
    
    return {
        labels: labels,
        datasets: datasets
    };
}

function prepareAxisChartData(data, config) {
    let processedData = data;
    
    console.log('准备轴图表数据:', {
        originalDataLength: data.length,
        config: config
    });
    
    // 如果需要聚合数据
    if (config.aggregationType !== 'none') {
        console.log('开始聚合数据...');
        processedData = aggregateData(data, config.xAxis, config.yAxis, config.aggregationType);
        console.log('聚合后数据长度:', processedData.length);
    }
    
    const labels = [];
    const values = [];
    
    processedData.forEach(row => {
        const xValue = String(row[config.xAxis] || '');
        const yValue = parseFloat(row[config.yAxis]) || 0;
        
        if (xValue) {
            labels.push(xValue);
            values.push(yValue);
        }
    });
    
    console.log('图表标签:', labels);
    console.log('图表数值:', values);
    
    const colors = generateColorsByScheme(config.colorScheme, config.primaryColor, values.length);
    console.log('生成的颜色:', colors);
    
    const dataset = {
        label: config.yAxis + (config.aggregationType !== 'none' ? ` (${getAggregationLabel(config.aggregationType)})` : ''),
        data: values,
        backgroundColor: config.type === 'line' ? colors[0].replace('1)', '0.1)') : colors,
        borderColor: config.type === 'line' ? colors[0] : colors.map(color => color.replace('0.8', '1')),
        borderWidth: 2
    };
    
    if (config.type === 'line') {
        dataset.fill = true;
        dataset.tension = 0; // 修改为直线连接
    }
    
    if (config.type === 'scatter') {
        dataset.showLine = false;
        dataset.pointRadius = 5;
        dataset.pointHoverRadius = 7;
        dataset.backgroundColor = colors[0];
        dataset.borderColor = colors[0];
    }
    
    const result = {
        labels: labels,
        datasets: [dataset]
    };
    
    console.log('最终图表数据:', result);
    return result;
}

function aggregateData(data, groupField, valueField, aggregationType) {
    console.log('聚合数据:', { groupField, valueField, aggregationType, dataLength: data.length }); // 调试信息
    
    if (!groupField || !valueField) {
        console.error('聚合字段不能为空');
        return data;
    }
    
    const grouped = {};
    
    // 按组字段分组
    data.forEach(row => {
        const groupValue = String(row[groupField] || '').trim();
        const numValue = parseFloat(row[valueField]);
        
        if (groupValue && !isNaN(numValue)) {
            if (!grouped[groupValue]) {
                grouped[groupValue] = [];
            }
            grouped[groupValue].push(numValue);
        }
    });
    
    console.log('分组结果:', grouped); // 调试信息
    
    // 对每组进行聚合计算
    const result = [];
    for (const [groupValue, values] of Object.entries(grouped)) {
        if (values.length === 0) continue;
        
        let aggregatedValue = 0;
        
        switch (aggregationType) {
            case 'sum':
                aggregatedValue = values.reduce((sum, val) => sum + val, 0);
                break;
            case 'average':
                aggregatedValue = values.reduce((sum, val) => sum + val, 0) / values.length;
                break;
            case 'max':
                aggregatedValue = Math.max(...values);
                break;
            case 'min':
                aggregatedValue = Math.min(...values);
                break;
            case 'count':
                aggregatedValue = values.length;
                break;
            default:
                aggregatedValue = values[0];
        }
        
        const newRow = {};
        newRow[groupField] = groupValue;
        newRow[valueField] = aggregatedValue;
        result.push(newRow);
    }
    
    console.log('聚合结果:', result); // 调试信息
    return result;
}

function getAggregationLabel(type) {
    const labels = {
        'sum': '总和',
        'average': '平均值',
        'max': '最大值',
        'min': '最小值',
        'count': '计数',
        'none': ''
    };
    return labels[type] || '';
}

function generateColors(count) {
    const colors = [
        'rgba(255, 99, 132, 0.8)',
        'rgba(54, 162, 235, 0.8)',
        'rgba(255, 205, 86, 0.8)',
        'rgba(75, 192, 192, 0.8)',
        'rgba(153, 102, 255, 0.8)',
        'rgba(255, 159, 64, 0.8)',
        'rgba(199, 199, 199, 0.8)',
        'rgba(83, 102, 255, 0.8)',
        'rgba(255, 99, 255, 0.8)',
        'rgba(99, 255, 132, 0.8)'
    ];
    
    const result = [];
    for (let i = 0; i < count; i++) {
        result.push(colors[i % colors.length]);
    }
    return result;
}

function generateColorsByScheme(scheme, primaryColor, count) {
    console.log('生成颜色方案:', scheme, '数量:', count); // 调试信息
    switch (scheme) {
        case 'blue':
            return generateBlueColors(count);
        case 'green':
            return generateGreenColors(count);
        case 'warm':
            return generateWarmColors(count);
        case 'custom':
            return generateCustomColors(primaryColor, count);
        default:
            return generateColors(count);
    }
}

function generateBlueColors(count) {
    const baseColors = [
        'rgba(13, 110, 253, 0.8)',
        'rgba(54, 162, 235, 0.8)',
        'rgba(0, 123, 255, 0.8)',
        'rgba(32, 201, 151, 0.8)',
        'rgba(111, 66, 193, 0.8)',
        'rgba(52, 58, 64, 0.8)'
    ];
    const result = generateColorVariations(baseColors, count);
    console.log('蓝色系颜色生成:', result);
    return result;
}

function generateGreenColors(count) {
    const baseColors = [
        'rgba(25, 135, 84, 0.8)',
        'rgba(75, 192, 192, 0.8)',
        'rgba(40, 167, 69, 0.8)',
        'rgba(32, 201, 151, 0.8)',
        'rgba(108, 117, 125, 0.8)',
        'rgba(134, 142, 150, 0.8)'
    ];
    const result = generateColorVariations(baseColors, count);
    console.log('绿色系颜色生成:', result);
    return result;
}

function generateWarmColors(count) {
    const baseColors = [
        'rgba(255, 99, 132, 0.8)',
        'rgba(255, 159, 64, 0.8)',
        'rgba(255, 205, 86, 0.8)',
        'rgba(220, 53, 69, 0.8)',
        'rgba(253, 126, 20, 0.8)',
        'rgba(255, 193, 7, 0.8)'
    ];
    const result = generateColorVariations(baseColors, count);
    console.log('暖色系颜色生成:', result);
    return result;
}

function generateCustomColors(primaryColor, count) {
    // 将hex颜色转换为RGB
    const rgb = hexToRgb(primaryColor);
    if (!rgb) {
        console.warn('无效的颜色值，使用默认配色');
        return generateColors(count);
    }
    
    const colors = [];
    for (let i = 0; i < count; i++) {
        // 生成颜色变化
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        const newHsl = {
            h: (hsl.h + (i * 30)) % 360,
            s: Math.max(0.3, hsl.s - (i * 0.1)),
            l: Math.max(0.3, Math.min(0.7, hsl.l + (i * 0.05)))
        };
        const newRgb = hslToRgb(newHsl.h, newHsl.s, newHsl.l);
        colors.push(`rgba(${newRgb.r}, ${newRgb.g}, ${newRgb.b}, 0.8)`);
    }
    console.log('自定义颜色生成:', colors);
    return colors;
}

function generateColorVariations(baseColors, count) {
    const result = [];
    for (let i = 0; i < count; i++) {
        const baseColor = baseColors[i % baseColors.length];
        if (i < baseColors.length) {
            result.push(baseColor);
        } else {
            // 生成变化的颜色
            const variation = Math.floor(i / baseColors.length);
            const alpha = Math.max(0.3, 0.8 - (variation * 0.15));
            result.push(baseColor.replace('0.8)', `${alpha})`));
        }
    }
    return result;
}

// 颜色转换工具函数
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
        h = s = 0;
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return { h: h * 360, s, l };
}

function hslToRgb(h, s, l) {
    h /= 360;
    const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
    };

    let r, g, b;
    if (s === 0) {
        r = g = b = l;
    } else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1/3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1/3);
    }
    return {
        r: Math.round(r * 255),
        g: Math.round(g * 255),
        b: Math.round(b * 255)
    };
}

// 多系列数据准备函数
function prepareMultiSeriesData(data, config) {
    console.log('准备多系列数据:', config);
    
    // 获取所有数值列作为不同系列
    const numericColumns = appState.columns.filter(col => {
        return col !== config.xAxis && data.some(row => !isNaN(parseFloat(row[col])));
    });
    
    if (numericColumns.length === 0) {
        throw new Error('没有找到可用的数值字段');
    }
    
    const labels = [];
    const datasets = [];
    const colors = generateColorsByScheme(config.colorScheme, config.primaryColor, numericColumns.length);
    
    // 获取X轴标签
    const uniqueLabels = [...new Set(data.map(row => String(row[config.xAxis] || '')))].filter(Boolean);
    labels.push(...uniqueLabels);
    
    // 为每个数值列创建一个数据系列
    numericColumns.forEach((column, index) => {
        const values = labels.map(label => {
            const row = data.find(r => String(r[config.xAxis]) === label);
            return row ? (parseFloat(row[column]) || 0) : 0;
        });
        
        const color = colors[index];
        const dataset = {
            label: column,
            data: values,
            borderColor: color,
            backgroundColor: config.type === 'area' ? color.replace('1)', '0.3)') : color.replace('1)', '0.1)'),
            borderWidth: 2,
            fill: config.type === 'area',
            tension: 0 // 修改为直线连接
        };
        
        datasets.push(dataset);
    });
    
    return {
        labels: labels,
        datasets: datasets
    };
}

// 表格渲染函数
function renderTable(config) {
    const container = document.getElementById('chartContainer');
    const chartActions = document.getElementById('chartActions');
    let data = appState.data;
    
    // 验证容器是否存在
    if (!container) {
        console.error('图表容器不存在');
        throw new Error('图表容器不存在');
    }
    
    // 销毁现有图表（如果有）
    if (currentChart) {
        currentChart.destroy();
        currentChart = null;
    }
    
    // 如果有聚合配置，应用聚合
    if (config.aggregationType !== 'none' && config.xAxis && config.yAxis) {
        data = aggregateData(data, config.xAxis, config.yAxis, config.aggregationType);
    }
    
    // 创建表格HTML
    const tableHTML = createTableHTML(data, config);
    
    // 清空容器并添加表格
    try {
        container.innerHTML = tableHTML;
    } catch (error) {
        console.error('创建表格失败:', error);
        throw new Error('无法创建数据表格');
    }
    
    // 显示操作按钮
    if (chartActions) {
        chartActions.style.display = 'block';
    }
    
    // 初始化表格功能
    initializeTableFeatures();
}

function createTableHTML(data, config) {
    if (!data || data.length === 0) {
        return '<div class="text-center p-4">暂无数据</div>';
    }
    
    const columns = Object.keys(data[0]);
    const pageSize = 50; // 每页显示条数
    const totalPages = Math.ceil(data.length / pageSize);
    
    let html = `
        <div class="table-toolbar">
            <div class="table-info">
                共 ${data.length} 条记录，${totalPages} 页
            </div>
            <div class="table-actions">
                <input type="text" class="table-search" placeholder="搜索..." id="tableSearch">
                <button class="btn btn-sm btn-outline-primary" onclick="exportTableToCSV()">
                    <i class="bi bi-download"></i> 导出CSV
                </button>
            </div>
        </div>
        <div class="data-table">
            <table id="dataTable">
                <thead>
                    <tr>
                        ${columns.map(col => `<th>${col}</th>`).join('')}
                    </tr>
                </thead>
                <tbody id="tableBody">
                    ${data.slice(0, pageSize).map(row => `
                        <tr>
                            ${columns.map(col => `<td title="${escapeHtml(String(row[col] || ''))}">${truncateText(String(row[col] || ''), 50)}</td>`).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    if (totalPages > 1) {
        html += `
            <div class="pagination-controls">
                <button class="pagination-btn" onclick="goToTablePage(1)" id="firstPageBtn">首页</button>
                <button class="pagination-btn" onclick="goToTablePage(${Math.max(1, 1 - 1)})" id="prevPageBtn">上一页</button>
                <span class="pagination-info">第 <span id="currentPage">1</span> 页 / 共 ${totalPages} 页</span>
                <button class="pagination-btn" onclick="goToTablePage(${Math.min(totalPages, 1 + 1)})" id="nextPageBtn">下一页</button>
                <button class="pagination-btn" onclick="goToTablePage(${totalPages})" id="lastPageBtn">末页</button>
            </div>
        `;
    }
    
    return html;
}

function initializeTableFeatures() {
    const searchInput = document.getElementById('tableSearch');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterTable(this.value);
        });
    }
}

function filterTable(searchTerm) {
    const tbody = document.getElementById('tableBody');
    const rows = tbody.getElementsByTagName('tr');
    const term = searchTerm.toLowerCase();
    
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(term) ? '' : 'none';
    }
}

function goToTablePage(page) {
    // 简化的分页实现
    console.log('切换到第', page, '页');
    // 这里可以实现完整的分页逻辑
}

function exportTableToCSV() {
    const table = document.getElementById('dataTable');
    if (!table) return;
    
    let csv = '';
    const rows = table.querySelectorAll('tr');
    
    for (let i = 0; i < rows.length; i++) {
        const cells = rows[i].querySelectorAll('th, td');
        const rowData = Array.from(cells).map(cell => `"${cell.textContent.replace(/"/g, '""')}"`);
        csv += rowData.join(',') + '\n';
    }
    
    // 下载CSV文件
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'table_data.csv';
    link.click();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getChartJSType(configType) {
    // 将配置类型映射到Chart.js的实际类型
    const typeMapping = {
        'table': 'line', // 不会实际使用，但需要有值
        'multiLine': 'line',
        'area': 'line',
        'horizontalBar': 'bar' // 条形图使用bar类型，通过配置来实现水平方向
    };
    
    return typeMapping[configType] || configType;
}

function renderChart(chartData, config) {
    const container = document.getElementById('chartContainer');
    const chartActions = document.getElementById('chartActions');
    
    // 验证容器是否存在
    if (!container) {
        console.error('图表容器不存在');
        throw new Error('图表容器不存在');
    }
    
    // 销毁现有图表
    if (currentChart) {
        currentChart.dispose();
        currentChart = null;
    }
    
    // 清空容器并创建图表div
    container.innerHTML = '';
    const chartDiv = document.createElement('div');
    chartDiv.id = 'chart';
    chartDiv.style.width = '100%';
    chartDiv.style.height = '400px';
    chartDiv.style.display = 'block';
    
    // 添加图表div到容器
    try {
        container.appendChild(chartDiv);
    } catch (error) {
        console.error('添加图表容器失败:', error);
        throw new Error('无法创建图表容器');
    }
    
    // 初始化ECharts实例
    const isMobile = window.innerWidth <= 768;
    const chartOptions = {
        renderer: 'canvas', // 移动端使用canvas以获得更好性能
        width: isMobile ? Math.min(window.innerWidth - 40, 400) : null,
        height: isMobile ? 300 : 400
    };
    
    currentChart = echarts.init(chartDiv, currentTheme === 'dark' ? 'dark' : null, chartOptions);
    
    // 创建ECharts配置
    const option = createEChartsOption(chartData, config);
    
    // 设置图表配置
    currentChart.setOption(option);
    
    // 添加高级交互功能
    addChartInteractions(currentChart, config);
    
    // 添加响应式支持
    window.addEventListener('resize', function() {
        if (currentChart) {
            currentChart.resize();
        }
    });
    
    // 显示图表操作按钮
    if (chartActions) {
        chartActions.style.display = 'block';
    }
    
    // 绑定导出和全屏事件
    initializeChartActions();
}

// 创建ECharts配置选项
function createEChartsOption(chartData, config) {
    const isMobile = window.innerWidth <= 768;
    
    const baseOption = {
        title: {
            text: config.title || '',
            left: 'center',
            textStyle: {
                fontSize: isMobile ? 14 : 16
            }
        },
        tooltip: {
            trigger: 'item',
            backgroundColor: 'rgba(0,0,0,0.8)',
            textStyle: {
                color: '#fff',
                fontSize: isMobile ? 11 : 12
            },
            confine: true // 限制在图表区域内
        },
        legend: {
            type: 'scroll',
            top: config.title ? (isMobile ? 35 : 40) : (isMobile ? 5 : 10),
            left: 'center',
            textStyle: {
                fontSize: isMobile ? 11 : 12
            },
            // 移动端优化图例
            ...(isMobile ? {
                orient: 'horizontal',
                itemWidth: 14,
                itemHeight: 14,
                itemGap: 8
            } : {})
        },
        toolbox: {
            show: !isMobile, // 移动端隐藏工具栏节省空间
            feature: {
                dataZoom: {
                    show: true,
                    title: {
                        zoom: '区域缩放',
                        back: '缩放还原'
                    }
                },
                dataView: { 
                    show: true, 
                    readOnly: false,
                    title: '数据视图'
                },
                magicType: { 
                    show: true, 
                    type: ['line', 'bar'],
                    title: {
                        line: '切换为折线图',
                        bar: '切换为柱状图'
                    }
                },
                restore: { 
                    show: true,
                    title: '还原'
                },
                saveAsImage: { 
                    show: true,
                    title: '保存为图片'
                }
            },
            right: 20,
            iconStyle: {
                borderWidth: isMobile ? 1 : 2
            }
        }
    };
    
    // 根据图表类型创建不同的配置
    switch (config.type) {
        case 'bar':
        case 'horizontalBar':
            return createBarOption(baseOption, chartData, config);
        case 'line':
        case 'area':
        case 'multiLine':
            return createLineOption(baseOption, chartData, config);
        case 'pie':
        case 'doughnut':
            return createPieOption(baseOption, chartData, config);
        case 'scatter':
            return createScatterOption(baseOption, chartData, config);
        case 'radar':
            return createRadarOption(baseOption, chartData, config);
        default:
            throw new Error('不支持的图表类型: ' + config.type);
    }
}

// 创建柱状图配置
function createBarOption(baseOption, chartData, config) {
    const isHorizontal = config.type === 'horizontalBar';
    
    return {
        ...baseOption,
        tooltip: {
            ...baseOption.tooltip,
            trigger: 'axis',
            axisPointer: {
                type: 'shadow'
            }
        },
        grid: {
            left: '3%',
            right: '4%',
            bottom: '3%',
            containLabel: true
        },
        xAxis: {
            type: isHorizontal ? 'value' : 'category',
            data: isHorizontal ? null : chartData.labels,
            name: isHorizontal ? config.yAxis : config.xAxis,
            nameLocation: 'middle',
            nameGap: 30
        },
        yAxis: {
            type: isHorizontal ? 'category' : 'value',
            data: isHorizontal ? chartData.labels : null,
            name: isHorizontal ? config.xAxis : config.yAxis,
            nameLocation: 'middle',
            nameGap: 50
        },
        series: chartData.datasets.map((dataset, index) => ({
            name: dataset.label,
            type: 'bar',
            data: dataset.data,
            itemStyle: {
                color: dataset.backgroundColor[0] || generateColorsByScheme(config.colorScheme, config.primaryColor, 1)[0]
            },
            emphasis: {
                focus: 'series'
            },
            animationDelay: (idx) => idx * 10
        })),
        dataZoom: isHorizontal ? [
            {
                type: 'slider',
                yAxisIndex: 0,
                left: '93%',
                start: 0,
                end: 100
            }
        ] : [
            {
                type: 'slider',
                xAxisIndex: 0,
                bottom: '10%',
                start: 0,
                end: 100
            }
        ]
    };
}

// 创建折线图配置
function createLineOption(baseOption, chartData, config) {
    const isArea = config.type === 'area';
    
    return {
        ...baseOption,
        tooltip: {
            ...baseOption.tooltip,
            trigger: 'axis'
        },
        grid: {
            left: '3%',
            right: '4%',
            bottom: '3%',
            containLabel: true
        },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: chartData.labels,
            name: config.xAxis,
            nameLocation: 'middle',
            nameGap: 30
        },
        yAxis: {
            type: 'value',
            name: config.yAxis,
            nameLocation: 'middle',
            nameGap: 50
        },
        series: chartData.datasets.map((dataset, index) => ({
            name: dataset.label,
            type: 'line',
            data: dataset.data,
            smooth: false, // 直线连接
            areaStyle: isArea ? {
                opacity: 0.3,
                color: dataset.backgroundColor || dataset.borderColor
            } : null,
            lineStyle: {
                color: dataset.borderColor || generateColorsByScheme(config.colorScheme, config.primaryColor, chartData.datasets.length)[index],
                width: 2
            },
            itemStyle: {
                color: dataset.borderColor || generateColorsByScheme(config.colorScheme, config.primaryColor, chartData.datasets.length)[index]
            },
            emphasis: {
                focus: 'series'
            },
            animationDelay: (idx) => idx * 5
        })),
        dataZoom: [
            {
                type: 'inside',
                start: 0,
                end: 100
            },
            {
                type: 'slider',
                bottom: '10%',
                start: 0,
                end: 100
            }
        ]
    };
}

// 创建饼图配置
function createPieOption(baseOption, chartData, config) {
    const isDoughnut = config.type === 'doughnut';
    
    return {
        ...baseOption,
        tooltip: {
            ...baseOption.tooltip,
            trigger: 'item',
            formatter: '{a} <br/>{b}: {c} ({d}%)'
        },
        series: [{
            name: config.title || '数据分布',
            type: 'pie',
            radius: isDoughnut ? ['40%', '70%'] : '50%',
            center: ['50%', '50%'],
            data: chartData.labels.map((label, index) => ({
                value: chartData.datasets[0].data[index],
                name: label,
                itemStyle: {
                    color: chartData.datasets[0].backgroundColor[index]
                }
            })),
            emphasis: {
                itemStyle: {
                    shadowBlur: 10,
                    shadowOffsetX: 0,
                    shadowColor: 'rgba(0, 0, 0, 0.5)'
                }
            },
            label: {
                show: true,
                formatter: '{b}: {d}%'
            },
            labelLine: {
                show: true
            },
            animationType: 'scale',
            animationEasing: 'elasticOut',
            animationDelay: (idx) => Math.random() * 200
        }]
    };
}

// 创建散点图配置
function createScatterOption(baseOption, chartData, config) {
    return {
        ...baseOption,
        tooltip: {
            ...baseOption.tooltip,
            trigger: 'item',
            formatter: function(params) {
                return `${params.seriesName}<br/>${config.xAxis}: ${params.value[0]}<br/>${config.yAxis}: ${params.value[1]}`;
            }
        },
        grid: {
            left: '3%',
            right: '4%',
            bottom: '3%',
            containLabel: true
        },
        xAxis: {
            type: 'value',
            name: config.xAxis,
            nameLocation: 'middle',
            nameGap: 30,
            splitLine: {
                show: true
            }
        },
        yAxis: {
            type: 'value',
            name: config.yAxis,
            nameLocation: 'middle',
            nameGap: 50,
            splitLine: {
                show: true
            }
        },
        series: [{
            name: config.title || '散点数据',
            type: 'scatter',
            data: chartData.labels.map((label, index) => [
                chartData.datasets[0].data[index], 
                chartData.datasets[0].data[index] || Math.random() * 100
            ]),
            symbolSize: 8,
            itemStyle: {
                color: chartData.datasets[0].backgroundColor[0] || generateColorsByScheme(config.colorScheme, config.primaryColor, 1)[0]
            },
            emphasis: {
                focus: 'series'
            }
        }],
        dataZoom: [
            {
                type: 'inside'
            },
            {
                type: 'slider',
                bottom: '10%'
            }
        ]
    };
}

// 创建雷达图配置
function createRadarOption(baseOption, chartData, config) {
    const indicators = chartData.labels.map(label => ({
        name: label,
        max: Math.max(...chartData.datasets.flatMap(d => d.data))
    }));
    
    return {
        ...baseOption,
        tooltip: {
            ...baseOption.tooltip,
            trigger: 'item'
        },
        radar: {
            indicator: indicators,
            shape: 'polygon',
            splitNumber: 5,
            axisName: {
                color: '#666'
            }
        },
        series: [{
            name: config.title || '雷达数据',
            type: 'radar',
            data: chartData.datasets.map((dataset, index) => ({
                value: dataset.data,
                name: dataset.label,
                areaStyle: {
                    opacity: 0.3,
                    color: dataset.backgroundColor || generateColorsByScheme(config.colorScheme, config.primaryColor, chartData.datasets.length)[index]
                },
                lineStyle: {
                    color: dataset.borderColor || generateColorsByScheme(config.colorScheme, config.primaryColor, chartData.datasets.length)[index],
                    width: 2
                }
            })),
            emphasis: {
                focus: 'series'
            }
        }]
    };
}

// 添加图表交互功能
function addChartInteractions(chart, config) {
    // 点击事件 - 高亮选中的数据
    chart.on('click', function(params) {
        console.log('点击数据:', params);
        
        // 显示详细信息
        if (params.data) {
            let message = `数据详情:\n`;
            message += `系列: ${params.seriesName}\n`;
            if (params.name) message += `类别: ${params.name}\n`;
            message += `数值: ${params.value}\n`;
            if (params.percent) message += `占比: ${params.percent}%`;
            
            showSuccessMessage(`点击了 ${params.name || params.seriesName}: ${params.value}`);
        }
    });
    
    // 双击事件 - 聚焦/取消聚焦
    chart.on('dblclick', function(params) {
        console.log('双击数据:', params);
        
        // 切换高亮状态
        chart.dispatchAction({
            type: 'highlight',
            seriesIndex: params.seriesIndex,
            dataIndex: params.dataIndex
        });
        
        setTimeout(() => {
            chart.dispatchAction({
                type: 'downplay',
                seriesIndex: params.seriesIndex,
                dataIndex: params.dataIndex
            });
        }, 2000);
    });
    
    // 图例选择事件
    chart.on('legendselectchanged', function(params) {
        console.log('图例选择变化:', params);
        showSuccessMessage(`${params.selected[params.name] ? '显示' : '隐藏'}了系列: ${params.name}`);
    });
    
    // 数据缩放事件
    chart.on('dataZoom', function(params) {
        console.log('数据缩放:', params);
        const start = Math.round(params.start);
        const end = Math.round(params.end);
        showSuccessMessage(`缩放范围: ${start}% - ${end}%`);
    });
    
    // 工具箱功能事件
    chart.on('magicTypeChanged', function(params) {
        console.log('图表类型切换:', params);
        showSuccessMessage(`切换为${params.currentType === 'line' ? '折线图' : '柱状图'}`);
    });
    
    // 添加键盘快捷键支持
    document.addEventListener('keydown', function(event) {
        if (!chart) return;
        
        switch(event.key) {
            case 'r':
            case 'R':
                if (event.ctrlKey) {
                    event.preventDefault();
                    // 重置缩放
                    chart.dispatchAction({
                        type: 'dataZoom',
                        start: 0,
                        end: 100
                    });
                    showSuccessMessage('已重置缩放');
                }
                break;
            case 's':
            case 'S':
                if (event.ctrlKey) {
                    event.preventDefault();
                    // 保存图片
                    downloadChart();
                }
                break;
            case 'f':
            case 'F':
                if (event.ctrlKey) {
                    event.preventDefault();
                    // 全屏
                    toggleFullscreen();
                }
                break;
        }
    });
}

function initializeChartActions() {
    const downloadBtn = document.getElementById('downloadChart');
    const downloadSVGBtn = document.getElementById('downloadSVG');
    const fullscreenBtn = document.getElementById('fullscreenChart');
    
    // 移除之前的事件监听器
    if (downloadBtn) {
        downloadBtn.replaceWith(downloadBtn.cloneNode(true));
    }
    if (downloadSVGBtn) {
        downloadSVGBtn.replaceWith(downloadSVGBtn.cloneNode(true));
    }
    if (fullscreenBtn) {
        fullscreenBtn.replaceWith(fullscreenBtn.cloneNode(true));
    }
    
    // 重新获取元素并绑定事件
    const newDownloadBtn = document.getElementById('downloadChart');
    const newDownloadSVGBtn = document.getElementById('downloadSVG');
    const newFullscreenBtn = document.getElementById('fullscreenChart');
    
    if (newDownloadBtn) {
        newDownloadBtn.addEventListener('click', downloadChart);
    }
    if (newDownloadSVGBtn) {
        newDownloadSVGBtn.addEventListener('click', downloadChartAsSVG);
    }
    if (newFullscreenBtn) {
        newFullscreenBtn.addEventListener('click', toggleFullscreen);
    }
}

function downloadChart() {
    if (!currentChart) {
        showErrorMessage('没有可下载的图表');
        return;
    }
    
    try {
        // 使用ECharts的getDataURL方法获取高质量PNG
        const dataURL = currentChart.getDataURL({
            type: 'png',
            pixelRatio: 2, // 高分辨率
            backgroundColor: '#fff' // 白色背景
        });
        
        // 创建下载链接
        const link = document.createElement('a');
        link.download = `chart_${Date.now()}.png`;
        link.href = dataURL;
        
        // 触发下载
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showSuccessMessage('高质量PNG图表下载成功！');
    } catch (error) {
        console.error('图表下载错误:', error);
        showErrorMessage('图表下载失败: ' + error.message);
    }
}

function downloadChartAsSVG() {
    // 检查是否为表格类型
    const container = document.getElementById('chartContainer');
    const table = container.querySelector('.data-table');
    
    if (table) {
        // 如果是表格，导出表格为SVG
        downloadTableAsSVG(table);
        return;
    }
    
    if (!currentChart) {
        showErrorMessage('没有可下载的图表');
        return;
    }
    
    try {
        // 使用ECharts原生SVG渲染能力
        // 创建一个临时的SVG渲染器
        const tempContainer = document.createElement('div');
        tempContainer.style.width = '800px';
        tempContainer.style.height = '600px';
        tempContainer.style.position = 'absolute';
        tempContainer.style.left = '-9999px';
        document.body.appendChild(tempContainer);
        
        // 初始化SVG渲染器
        const svgChart = echarts.init(tempContainer, currentTheme === 'dark' ? 'dark' : null, {
            renderer: 'svg',
            width: 800,
            height: 600
        });
        
        // 获取当前图表的配置
        const currentOption = currentChart.getOption();
        
        // 设置高质量的SVG配置
        const svgOption = {
            ...currentOption,
            animation: false, // 禁用动画以获得静态SVG
            title: {
                ...currentOption.title,
                textStyle: {
                    ...currentOption.title?.textStyle,
                    fontSize: 18
                }
            }
        };
        
        svgChart.setOption(svgOption);
        
        // 获取SVG字符串
        const svgString = svgChart.renderToSVGString();
        
        // 清理临时元素
        svgChart.dispose();
        document.body.removeChild(tempContainer);
        
        // 创建Blob并下载
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const link = document.createElement('a');
        link.download = `chart_${Date.now()}.svg`;
        link.href = URL.createObjectURL(blob);
        
        // 触发下载
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        
        showSuccessMessage('高质量SVG图表下载成功！支持无损缩放和编辑');
    } catch (error) {
        console.error('SVG下载错误:', error);
        // 如果ECharts SVG渲染失败，回退到PNG转SVG的方法
        fallbackToCanvasSVG();
    }
}

function fallbackToCanvasSVG() {
    try {
        // 获取PNG数据URL
        const dataURL = currentChart.getDataURL({
            type: 'png',
            pixelRatio: 2,
            backgroundColor: '#fff'
        });
        
        // 创建包含图片的SVG
        const img = new Image();
        img.onload = function() {
            const svgString = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${img.width}" height="${img.height}" viewBox="0 0 ${img.width} ${img.height}" 
     xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <title>Chart Export</title>
    <image width="100%" height="100%" xlink:href="${dataURL}"/>
</svg>`;
            
            const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            const link = document.createElement('a');
            link.download = `chart_${Date.now()}.svg`;
            link.href = URL.createObjectURL(blob);
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            
            showSuccessMessage('SVG图表下载成功！（基于PNG嵌入）');
        };
        img.src = dataURL;
    } catch (error) {
        console.error('备用SVG导出失败:', error);
        showErrorMessage('SVG导出失败，请尝试PNG格式');
    }
}

function canvasToSVG(canvas, chart) {
    const width = canvas.width;
    const height = canvas.height;
    const chartConfig = chart.config;
    const chartData = chartConfig.data;
    
    // 创建基本的SVG结构
    let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" 
     xmlns="http://www.w3.org/2000/svg">
    <defs>
        <style>
            .chart-title { font-family: Arial, sans-serif; font-size: 16px; font-weight: bold; text-anchor: middle; }
            .axis-label { font-family: Arial, sans-serif; font-size: 12px; fill: #666; }
            .legend-text { font-family: Arial, sans-serif; font-size: 11px; fill: #333; }
        </style>
    </defs>
    <rect width="100%" height="100%" fill="white"/>
`;
    
    // 添加图表标题
    if (chartConfig.options.plugins?.title?.display && chartConfig.options.plugins.title.text) {
        svg += `    <text x="${width/2}" y="30" class="chart-title">${chartConfig.options.plugins.title.text}</text>\n`;
    }
    
    // 根据图表类型生成不同的SVG内容
    const chartType = chartConfig.type;
    
    if (chartType === 'pie' || chartType === 'doughnut') {
        svg += generatePieSVG(chartData, width, height, chartType === 'doughnut');
    } else if (chartType === 'bar') {
        svg += generateBarSVG(chartData, width, height, chartConfig);
    } else if (chartType === 'line') {
        svg += generateLineSVG(chartData, width, height, chartConfig);
    } else {
        // 对于其他类型，提供一个简单的占位符
        svg += `    <text x="${width/2}" y="${height/2}" class="chart-title" fill="#999">
            SVG导出暂不支持${chartType}类型图表
        </text>`;
    }
    
    svg += '</svg>';
    return svg;
}

function generatePieSVG(data, width, height, isDoughnut = false) {
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 4;
    const innerRadius = isDoughnut ? radius * 0.5 : 0;
    
    let svg = '';
    let currentAngle = -Math.PI / 2; // 从顶部开始
    
    const total = data.datasets[0].data.reduce((sum, value) => sum + value, 0);
    
    data.datasets[0].data.forEach((value, index) => {
        const angle = (value / total) * 2 * Math.PI;
        const endAngle = currentAngle + angle;
        
        const x1 = centerX + Math.cos(currentAngle) * radius;
        const y1 = centerY + Math.sin(currentAngle) * radius;
        const x2 = centerX + Math.cos(endAngle) * radius;
        const y2 = centerY + Math.sin(endAngle) * radius;
        
        const largeArcFlag = angle > Math.PI ? 1 : 0;
        const color = data.datasets[0].backgroundColor[index] || '#999';
        
        if (isDoughnut) {
            const x1Inner = centerX + Math.cos(currentAngle) * innerRadius;
            const y1Inner = centerY + Math.sin(currentAngle) * innerRadius;
            const x2Inner = centerX + Math.cos(endAngle) * innerRadius;
            const y2Inner = centerY + Math.sin(endAngle) * innerRadius;
            
            svg += `    <path d="M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x2Inner} ${y2Inner} A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${x1Inner} ${y1Inner} Z" 
                fill="${color}" stroke="white" stroke-width="2"/>\n`;
        } else {
            svg += `    <path d="M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z" 
                fill="${color}" stroke="white" stroke-width="2"/>\n`;
        }
        
        currentAngle = endAngle;
    });
    
    return svg;
}

function generateBarSVG(data, width, height, config) {
    const margin = { top: 60, right: 40, bottom: 60, left: 60 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    
    let svg = '';
    const labels = data.labels;
    const values = data.datasets[0].data;
    const maxValue = Math.max(...values);
    const barWidth = chartWidth / labels.length * 0.8;
    const barSpacing = chartWidth / labels.length * 0.2;
    
    // 绘制坐标轴
    svg += `    <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${height - margin.bottom}" stroke="#ccc" stroke-width="1"/>\n`;
    svg += `    <line x1="${margin.left}" y1="${height - margin.bottom}" x2="${width - margin.right}" y2="${height - margin.bottom}" stroke="#ccc" stroke-width="1"/>\n`;
    
    // 绘制柱状图
    values.forEach((value, index) => {
        const barHeight = (value / maxValue) * chartHeight;
        const x = margin.left + index * (barWidth + barSpacing) + barSpacing / 2;
        const y = height - margin.bottom - barHeight;
        const color = data.datasets[0].backgroundColor[index] || '#4299E1';
        
        svg += `    <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="${color}" stroke="white" stroke-width="1"/>\n`;
        
        // 添加标签
        svg += `    <text x="${x + barWidth/2}" y="${height - margin.bottom + 20}" class="axis-label" text-anchor="middle">${labels[index]}</text>\n`;
    });
    
    return svg;
}

function generateLineSVG(data, width, height, config) {
    const margin = { top: 60, right: 40, bottom: 60, left: 60 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    
    let svg = '';
    const labels = data.labels;
    const datasets = data.datasets;
    
    // 计算数据范围
    let maxValue = -Infinity;
    let minValue = Infinity;
    datasets.forEach(dataset => {
        dataset.data.forEach(value => {
            maxValue = Math.max(maxValue, value);
            minValue = Math.min(minValue, value);
        });
    });
    
    const valueRange = maxValue - minValue;
    
    // 绘制坐标轴
    svg += `    <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${height - margin.bottom}" stroke="#ccc" stroke-width="1"/>\n`;
    svg += `    <line x1="${margin.left}" y1="${height - margin.bottom}" x2="${width - margin.right}" y2="${height - margin.bottom}" stroke="#ccc" stroke-width="1"/>\n`;
    
    // 绘制每个数据系列
    datasets.forEach((dataset, datasetIndex) => {
        const color = dataset.borderColor || '#4299E1';
        let pathData = '';
        
        dataset.data.forEach((value, index) => {
            const x = margin.left + (index / (labels.length - 1)) * chartWidth;
            const y = height - margin.bottom - ((value - minValue) / valueRange) * chartHeight;
            
            if (index === 0) {
                pathData += `M ${x} ${y}`;
            } else {
                pathData += ` L ${x} ${y}`;
            }
            
            // 绘制数据点
            svg += `    <circle cx="${x}" cy="${y}" r="3" fill="${color}" stroke="white" stroke-width="2"/>\n`;
        });
        
        // 绘制线条
        svg += `    <path d="${pathData}" fill="none" stroke="${color}" stroke-width="2"/>\n`;
    });
    
    // 添加X轴标签
    labels.forEach((label, index) => {
        const x = margin.left + (index / (labels.length - 1)) * chartWidth;
        svg += `    <text x="${x}" y="${height - margin.bottom + 20}" class="axis-label" text-anchor="middle">${label}</text>\n`;
    });
    
    return svg;
}

function downloadTableAsSVG(table) {
    try {
        const rows = table.querySelectorAll('tr');
        const cellPadding = 10;
        const cellHeight = 30;
        const cellMinWidth = 100;
        
        // 计算表格尺寸
        let maxCols = 0;
        rows.forEach(row => {
            maxCols = Math.max(maxCols, row.cells.length);
        });
        
        const tableWidth = maxCols * cellMinWidth + (maxCols + 1) * cellPadding;
        const tableHeight = rows.length * cellHeight + (rows.length + 1) * cellPadding;
        
        let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${tableWidth}" height="${tableHeight}" viewBox="0 0 ${tableWidth} ${tableHeight}" 
     xmlns="http://www.w3.org/2000/svg">
    <defs>
        <style>
            .table-header { font-family: Arial, sans-serif; font-size: 12px; font-weight: bold; fill: white; }
            .table-cell { font-family: Arial, sans-serif; font-size: 11px; fill: #333; }
        </style>
    </defs>
    <rect width="100%" height="100%" fill="white" stroke="#ddd"/>
`;
        
        let y = cellPadding;
        rows.forEach((row, rowIndex) => {
            let x = cellPadding;
            const isHeader = row.parentElement.tagName === 'THEAD';
            
            for (let cellIndex = 0; cellIndex < maxCols; cellIndex++) {
                const cell = row.cells[cellIndex];
                const cellText = cell ? cell.textContent.trim() : '';
                
                // 绘制单元格背景
                const bgColor = isHeader ? '#007bff' : (rowIndex % 2 === 0 ? '#f8f9fa' : 'white');
                svg += `    <rect x="${x}" y="${y}" width="${cellMinWidth}" height="${cellHeight}" fill="${bgColor}" stroke="#ddd"/>\n`;
                
                // 绘制文本
                const textClass = isHeader ? 'table-header' : 'table-cell';
                const textY = y + cellHeight / 2 + 4; // 垂直居中
                svg += `    <text x="${x + 5}" y="${textY}" class="${textClass}">${escapeXML(cellText)}</text>\n`;
                
                x += cellMinWidth;
            }
            y += cellHeight;
        });
        
        svg += '</svg>';
        
        // 下载SVG
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const link = document.createElement('a');
        link.download = `table_${Date.now()}.svg`;
        link.href = URL.createObjectURL(blob);
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        
        showSuccessMessage('表格SVG下载成功！');
    } catch (error) {
        console.error('表格SVG下载错误:', error);
        showErrorMessage('表格SVG下载失败: ' + error.message);
    }
}

function escapeXML(text) {
    return text.replace(/[<>&'"]/g, function (c) {
        switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case '\'': return '&apos;';
            case '"': return '&quot;';
        }
    });
}

function toggleFullscreen() {
    const chartContainer = document.getElementById('chartContainer');
    
    if (!document.fullscreenElement) {
        // 进入全屏
        chartContainer.requestFullscreen().then(() => {
            chartContainer.classList.add('fullscreen-chart');
            document.getElementById('fullscreenChart').innerHTML = '<i class="bi bi-fullscreen-exit"></i> 退出全屏';
            
            // 重新调整图表大小
            if (currentChart) {
                setTimeout(() => currentChart.resize(), 100);
            }
        }).catch(err => {
            console.error('进入全屏失败:', err);
            showErrorMessage('无法进入全屏模式');
        });
    } else {
        // 退出全屏
        document.exitFullscreen().then(() => {
            chartContainer.classList.remove('fullscreen-chart');
            document.getElementById('fullscreenChart').innerHTML = '<i class="bi bi-arrows-fullscreen"></i> 全屏查看';
            
            // 重新调整图表大小
            if (currentChart) {
                setTimeout(() => currentChart.resize(), 100);
            }
        });
    }
}

function getChartOptions(config) {
    const baseOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            title: {
                display: !!config.title,
                text: config.title,
                font: {
                    size: 16,
                    weight: 'bold'
                }
            },
            legend: {
                display: true,
                position: 'top'
            }
        }
    };
    
    // 根据图表类型添加特定配置
    if (['bar', 'horizontalBar', 'line', 'scatter', 'multiLine', 'area'].includes(config.type)) {
        // 条形图需要特殊的坐标轴配置
        if (config.type === 'horizontalBar') {
            baseOptions.indexAxis = 'y'; // 设置为水平方向
            baseOptions.scales = {
                x: {
                    title: {
                        display: !!config.yAxis, // 注意：条形图中X轴显示数值
                        text: config.yAxis
                    },
                    beginAtZero: true
                },
                y: {
                    title: {
                        display: !!config.xAxis, // 注意：条形图中Y轴显示标签
                        text: config.xAxis
                    }
                }
            };
        } else {
            baseOptions.scales = {
                x: {
                    title: {
                        display: !!config.xAxis,
                        text: config.xAxis
                    }
                },
                y: {
                    title: {
                        display: !!config.yAxis,
                        text: config.yAxis
                    },
                    beginAtZero: true
                }
            };
        }
        
        // 多系列折线图特定配置
        if (config.type === 'multiLine') {
            baseOptions.interaction = {
                mode: 'index',
                intersect: false
            };
            baseOptions.plugins.tooltip = {
                mode: 'index',
                intersect: false
            };
        }
        
        // 面积图特定配置
        if (config.type === 'area') {
            baseOptions.elements = {
                line: {
                    tension: 0, // 修改为直线连接
                    fill: true
                }
            };
        }
    }
    
    if (config.type === 'radar') {
        baseOptions.scales = {
            r: {
                beginAtZero: true
            }
        };
    }
    
    return baseOptions;
}

// 模板管理
function initializeTemplates() {
    const saveBtn = document.getElementById('saveTemplate');
    const clearBtn = document.getElementById('clearTemplates');
    const importBtn = document.getElementById('importTemplates');
    const exportBtn = document.getElementById('exportTemplates');
    const previewBtn = document.getElementById('previewCurrentLayout');
    const templateFileInput = document.getElementById('templateFileInput');
    const multiChartBtn = document.getElementById('openMultiChart');
    
    saveBtn.addEventListener('click', saveCurrentTemplate);
    clearBtn.addEventListener('click', clearAllTemplates);
    importBtn.addEventListener('click', () => templateFileInput.click());
    exportBtn.addEventListener('click', exportTemplates);
    previewBtn.addEventListener('click', previewCurrentLayout);
    multiChartBtn.addEventListener('click', openMultiChartManager);
    templateFileInput.addEventListener('change', handleTemplateImport);
    
    // 初始化布局预览
    initializeLayoutPreview();
    
    updateTemplatesList();
}

function saveCurrentTemplate() {
    const nameInput = document.getElementById('templateName');
    const descInput = document.getElementById('templateDescription');
    const widthInput = document.getElementById('layoutWidth');
    const heightInput = document.getElementById('layoutHeight');
    const gridEnabled = document.getElementById('enableGrid').checked;
    
    const name = nameInput.value.trim();
    if (!name) {
        showErrorMessage('请输入模板名称');
        return;
    }
    
    if (!currentChart) {
        showErrorMessage('请先生成图表');
        return;
    }
    
    const description = descInput.value.trim();
    const layoutConfig = {
        width: parseInt(widthInput.value) || 600,
        height: parseInt(heightInput.value) || 400,
        position: { x: 0, y: 0 },
        grid: { enabled: gridEnabled, size: 20 }
    };
    
    try {
        const template = appState.saveTemplate(name, description, layoutConfig);
        nameInput.value = '';
        descInput.value = '';
        updateTemplatesList();
        updateLayoutPreview();
        showSuccessMessage('模板保存成功！');
    } catch (error) {
        console.error('保存模板错误:', error);
        showErrorMessage('保存模板失败: ' + error.message);
    }
}

function clearAllTemplates() {
    if (appState.templates.length === 0) {
        showInfoMessage('没有模板需要清空');
        return;
    }
    
    if (confirm('确定要清空所有模板吗？此操作不可恢复。')) {
        appState.clearTemplates();
        updateTemplatesList();
        showSuccessMessage('模板已清空');
    }
}

// 导出模板功能
function exportTemplates() {
    if (appState.templates.length === 0) {
        showInfoMessage('没有模板可以导出');
        return;
    }
    
    try {
        const exportData = appState.exportTemplates();
        const blob = new Blob([exportData], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `datasuit_templates_${new Date().getTime()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showSuccessMessage(`成功导出 ${appState.templates.length} 个模板`);
    } catch (error) {
        console.error('导出模板错误:', error);
        showErrorMessage('导出模板失败: ' + error.message);
    }
}

// 处理模板导入
function handleTemplateImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (!file.name.endsWith('.json')) {
        showErrorMessage('请选择JSON格式的模板文件');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedCount = appState.importTemplates(e.target.result);
            updateTemplatesList();
            showSuccessMessage(`成功导入 ${importedCount} 个模板`);
        } catch (error) {
            console.error('导入模板错误:', error);
            showErrorMessage('导入模板失败: ' + error.message);
        }
    };
    
    reader.onerror = function() {
        showErrorMessage('读取文件失败');
    };
    
    reader.readAsText(file);
    // 清空文件输入框
    event.target.value = '';
}

// 初始化布局预览
function initializeLayoutPreview() {
    updateLayoutPreview();
    
    // 监听布局参数变化
    document.getElementById('layoutWidth').addEventListener('input', updateLayoutPreview);
    document.getElementById('layoutHeight').addEventListener('input', updateLayoutPreview);
    document.getElementById('enableGrid').addEventListener('change', updateLayoutPreview);
}

// 更新布局预览
function updateLayoutPreview() {
    const preview = document.getElementById('layoutPreview');
    const width = parseInt(document.getElementById('layoutWidth').value) || 600;
    const height = parseInt(document.getElementById('layoutHeight').value) || 400;
    const gridEnabled = document.getElementById('enableGrid').checked;
    
    const scaleX = 200 / width;
    const scaleY = 150 / height;
    const scale = Math.min(scaleX, scaleY);
    
    preview.innerHTML = `
        <div class="preview-container" style="width: ${width * scale}px; height: ${height * scale}px; position: relative; border: 2px solid #dee2e6; border-radius: 4px; background: ${gridEnabled ? 'repeating-linear-gradient(0deg, transparent, transparent 9px, #f8f9fa 9px, #f8f9fa 10px), repeating-linear-gradient(90deg, transparent, transparent 9px, #f8f9fa 9px, #f8f9fa 10px)' : '#fff'};">
            <div class="chart-placeholder" style="position: absolute; top: 10px; left: 10px; right: 10px; bottom: 10px; border: 2px dashed #0d6efd; border-radius: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(13, 110, 253, 0.1);">
                <i class="bi bi-graph-up" style="font-size: ${Math.min(24 * scale, 16)}px; color: #0d6efd;"></i>
                <small style="font-size: ${Math.min(12 * scale, 10)}px; color: #6c757d; margin-top: 4px;">
                    ${appState.chartConfig.title || '当前图表'}
                </small>
            </div>
        </div>
    `;
}

// 预览当前布局
function previewCurrentLayout() {
    const modal = new bootstrap.Modal(document.getElementById('layoutPreviewModal'));
    const preview = document.getElementById('fullLayoutPreview');
    
    const width = parseInt(document.getElementById('layoutWidth').value) || 600;
    const height = parseInt(document.getElementById('layoutHeight').value) || 400;
    const gridEnabled = document.getElementById('enableGrid').checked;
    
    // 创建完整尺寸的预览
    preview.innerHTML = `
        <div class="layout-container" style="width: ${width}px; height: ${height}px; margin: 0 auto; border: 2px solid #dee2e6; border-radius: 8px; position: relative; background: ${gridEnabled ? 'repeating-linear-gradient(0deg, transparent, transparent 19px, #f8f9fa 19px, #f8f9fa 20px), repeating-linear-gradient(90deg, transparent, transparent 19px, #f8f9fa 19px, #f8f9fa 20px)' : '#fff'};">
            <div class="chart-preview" style="position: absolute; top: 20px; left: 20px; right: 20px; bottom: 20px; border: 3px dashed #0d6efd; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(13, 110, 253, 0.05);">
                <i class="bi bi-graph-up" style="font-size: 48px; color: #0d6efd; margin-bottom: 16px;"></i>
                <h5 style="color: #0d6efd; margin-bottom: 8px;">${appState.chartConfig.title || '当前图表'}</h5>
                <p style="color: #6c757d; margin: 0; text-align: center;">
                    类型: ${getChartTypeName(appState.chartConfig.type)}<br>
                    尺寸: ${width - 40} × ${height - 40} px
                </p>
            </div>
        </div>
        <div class="mt-3 text-center">
            <small class="text-muted">
                <i class="bi bi-info-circle"></i>
                这是您的图表在模板中的实际显示效果预览
            </small>
        </div>
    `;
    
    modal.show();
}

function updateTemplatesList() {
    const container = document.getElementById('templatesList');
    const templates = appState.templates;
    
    if (templates.length === 0) {
        container.innerHTML = `
            <div class="templates-empty">
                <div class="text-center text-muted">
                    <i class="bi bi-collection display-4"></i>
                    <p class="mt-2">暂无保存的模板</p>
                    <p class="small">保存您的图表配置作为模板，方便复用</p>
                </div>
            </div>
        `;
        return;
    }
    
    const html = templates.map(template => {
        const isNewVersion = template.metadata && template.metadata.version === '2.0';
        const chartCount = isNewVersion ? template.metadata.chartCount : 1;
        const layoutInfo = template.layout ? `${template.layout.width}×${template.layout.height}` : '默认尺寸';
        
        return `
            <div class="template-item" data-template-id="${template.id}">
                <div class="template-header">
                    <div class="template-title">${escapeHtml(template.name)}</div>
                    <div class="template-badges">
                        ${isNewVersion ? '<span class="badge bg-primary">增强版</span>' : '<span class="badge bg-secondary">标准版</span>'}
                        ${chartCount > 1 ? `<span class="badge bg-success">${chartCount}图表</span>` : ''}
                    </div>
                </div>
                ${template.description ? `<div class="template-description">${escapeHtml(template.description)}</div>` : ''}
                <div class="template-meta">
                    <div class="meta-info">
                        <span>
                            <i class="bi bi-graph-up"></i>
                            ${getChartTypeName(template.config.type)}
                        </span>
                        <span>
                            <i class="bi bi-aspect-ratio"></i>
                            ${layoutInfo}
                        </span>
                        <span>
                            <i class="bi bi-clock"></i>
                            ${new Date(template.createdAt).toLocaleDateString()}
                        </span>
                    </div>
                    <div class="template-actions">
                        <button class="btn btn-outline-primary btn-sm" onclick="previewTemplate(${template.id})" title="预览">
                            <i class="bi bi-eye"></i>
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="applyTemplate(${template.id})" title="应用">
                            <i class="bi bi-play"></i>
                        </button>
                        <button class="btn btn-outline-secondary btn-sm" onclick="duplicateTemplate(${template.id})" title="复制">
                            <i class="bi bi-files"></i>
                        </button>
                        <button class="btn btn-outline-danger btn-sm" onclick="deleteTemplate(${template.id})" title="删除">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    container.innerHTML = html;
}

function getChartTypeName(type) {
    const typeNames = {
        'table': '数据表格',
        'bar': '柱状图',
        'horizontalBar': '条形图',
        'line': '折线图',
        'area': '面积图',
        'multiLine': '多系列折线图',
        'pie': '饼图',
        'doughnut': '环形图',
        'scatter': '散点图',
        'polarArea': '极区图',
        'radar': '雷达图'
    };
    return typeNames[type] || type;
}

function previewTemplate(templateId) {
    const template = appState.templates.find(t => t.id === templateId);
    if (!template) return;
    
    const modal = new bootstrap.Modal(document.getElementById('templateModal'));
    const preview = document.getElementById('templatePreview');
    
    const isNewVersion = template.metadata && template.metadata.version === '2.0';
    const layout = template.layout || { width: 600, height: 400 };
    const chartCount = isNewVersion ? template.metadata.chartCount : 1;
    
    preview.innerHTML = `
        <div class="row">
            <div class="col-md-6">
                <h6>基本信息</h6>
                <table class="table table-sm">
                    <tr><td><strong>名称:</strong></td><td>${escapeHtml(template.name)}</td></tr>
                    <tr><td><strong>类型:</strong></td><td>${getChartTypeName(template.config.type)}</td></tr>
                    <tr><td><strong>版本:</strong></td><td>${isNewVersion ? '增强版 2.0' : '标准版 1.0'}</td></tr>
                    ${template.description ? `<tr><td><strong>描述:</strong></td><td>${escapeHtml(template.description)}</td></tr>` : ''}
                    <tr><td><strong>创建时间:</strong></td><td>${new Date(template.createdAt).toLocaleString()}</td></tr>
                </table>
                
                <h6>配置详情</h6>
                <table class="table table-sm">
                    <tr><td><strong>图表标题:</strong></td><td>${template.config.title || '无'}</td></tr>
                    ${template.config.xAxis ? `<tr><td><strong>X轴:</strong></td><td>${template.config.xAxis}</td></tr>` : ''}
                    ${template.config.yAxis ? `<tr><td><strong>Y轴:</strong></td><td>${template.config.yAxis}</td></tr>` : ''}
                    ${template.config.dataField ? `<tr><td><strong>数据字段:</strong></td><td>${template.config.dataField}</td></tr>` : ''}
                    ${template.config.labelField ? `<tr><td><strong>标签字段:</strong></td><td>${template.config.labelField}</td></tr>` : ''}
                    ${template.config.aggregationType && template.config.aggregationType !== 'none' ? `<tr><td><strong>聚合方式:</strong></td><td>${getAggregationLabel(template.config.aggregationType)}</td></tr>` : ''}
                    <tr><td><strong>颜色方案:</strong></td><td>${getColorSchemeLabel(template.config.colorScheme || 'default')}</td></tr>
                </table>
            </div>
            <div class="col-md-6">
                <h6>布局预览</h6>
                <div class="layout-preview-container" style="border: 2px solid #dee2e6; border-radius: 8px; padding: 16px; background: #f8f9fa;">
                    <div class="layout-frame" style="width: 240px; height: 180px; margin: 0 auto; border: 2px solid #6c757d; border-radius: 4px; position: relative; background: ${layout.grid && layout.grid.enabled ? 'repeating-linear-gradient(0deg, transparent, transparent 9px, #e9ecef 9px, #e9ecef 10px), repeating-linear-gradient(90deg, transparent, transparent 9px, #e9ecef 9px, #e9ecef 10px)' : '#fff'};">
                        <div class="chart-preview" style="position: absolute; top: 8px; left: 8px; right: 8px; bottom: 8px; border: 2px dashed #0d6efd; border-radius: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(13, 110, 253, 0.1);">
                            <i class="bi bi-graph-up" style="font-size: 24px; color: #0d6efd;"></i>
                            <small style="color: #0d6efd; margin-top: 4px; text-align: center;">
                                ${template.config.title || '图表 1'}
                            </small>
                        </div>
                    </div>
                    <div class="text-center mt-2">
                        <small class="text-muted">
                            尺寸: ${layout.width} × ${layout.height} px
                            ${chartCount > 1 ? `<br>包含 ${chartCount} 个图表` : ''}
                        </small>
                    </div>
                </div>
                
                ${isNewVersion && template.metadata ? `
                    <h6 class="mt-3">高级功能</h6>
                    <div class="feature-list">
                        ${template.metadata.features.map(feature => `
                            <span class="badge bg-light text-dark me-1 mb-1">
                                <i class="bi bi-check-circle-fill text-success"></i>
                                ${getFeatureLabel(feature)}
                            </span>
                        `).join('')}
                    </div>
                ` : ''}
            </div>
        </div>
    `;
    
    // 设置应用按钮
    document.getElementById('applyTemplate').onclick = () => {
        modal.hide();
        applyTemplate(templateId);
    };
    
    modal.show();
}

function applyTemplate(templateId) {
    const template = appState.templates.find(t => t.id === templateId);
    if (!template) return;
    
    if (!appState.data || appState.data.length === 0) {
        showErrorMessage('请先上传数据文件');
        return;
    }
    
    // 应用模板配置
    const config = template.config;
    
    // 检查字段是否存在
    const availableColumns = appState.columns;
    const missingFields = [];
    
    if (config.xAxis && !availableColumns.includes(config.xAxis)) {
        missingFields.push(`X轴字段: ${config.xAxis}`);
    }
    if (config.yAxis && !availableColumns.includes(config.yAxis)) {
        missingFields.push(`Y轴字段: ${config.yAxis}`);
    }
    if (config.dataField && !availableColumns.includes(config.dataField)) {
        missingFields.push(`数据字段: ${config.dataField}`);
    }
    if (config.labelField && !availableColumns.includes(config.labelField)) {
        missingFields.push(`标签字段: ${config.labelField}`);
    }
    
    if (missingFields.length > 0) {
        showErrorMessage('模板中的以下字段在当前数据中不存在：\n' + missingFields.join('\n'));
        return;
    }
    
    // 更新UI
    document.getElementById('chartType').value = config.type;
    document.getElementById('chartTitle').value = config.title || '';
    document.getElementById('xAxis').value = config.xAxis || '';
    document.getElementById('yAxis').value = config.yAxis || '';
    document.getElementById('dataField').value = config.dataField || '';
    document.getElementById('labelField').value = config.labelField || '';
    document.getElementById('aggregationType').value = config.aggregationType || 'none';
    
    // 设置颜色方案
    const colorScheme = config.colorScheme || 'default';
    const colorRadio = document.querySelector(`input[name="colorScheme"][value="${colorScheme}"]`);
    if (colorRadio) {
        colorRadio.checked = true;
        handleColorSchemeChange();
    }
    
    if (config.primaryColor) {
        document.getElementById('primaryColor').value = config.primaryColor;
    }
    
    // 更新配置
    appState.setChartConfig(config);
    handleChartTypeChange();
    
    // 自动生成图表
    generateChart();
    
    // 跳转到图表配置步骤
    goToStep(2);
    
    showSuccessMessage('模板应用成功！');
}

function getColorSchemeLabel(scheme) {
    const labels = {
        'default': '默认配色',
        'blue': '蓝色系',
        'green': '绿色系',
        'warm': '暖色系',
        'custom': '自定义'
    };
    return labels[scheme] || '默认配色';
}

function getFeatureLabel(feature) {
    const labels = {
        'layout': '布局管理',
        'multiChart': '多图表',
        'preview': '实时预览',
        'export': '导出功能',
        'import': '导入功能'
    };
    return labels[feature] || feature;
}

// 复制模板
function duplicateTemplate(templateId) {
    try {
        const duplicatedTemplate = appState.duplicateTemplate(templateId);
        updateTemplatesList();
        showSuccessMessage(`模板 "${duplicatedTemplate.name}" 复制成功`);
    } catch (error) {
        console.error('复制模板错误:', error);
        showErrorMessage('复制模板失败: ' + error.message);
    }
}

// 显示模板预览提示
function showTemplatePreviewHint() {
    // 检查是否已经显示过提示
    if (localStorage.getItem('templatePreviewHintShown')) {
        return;
    }
    
    // 创建提示消息
    const hintMessage = document.createElement('div');
    hintMessage.className = 'alert alert-info alert-dismissible fade show position-fixed';
    hintMessage.style.cssText = 'top: 20px; right: 20px; z-index: 1050; max-width: 350px;';
    hintMessage.innerHTML = `
        <div class="d-flex align-items-center">
            <i class="bi bi-lightbulb me-2"></i>
            <div>
                <strong>提示:</strong> 图表已生成！您可以在第3步中预览此图表在模板中的效果，并保存为模板供下次使用。
            </div>
        </div>
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        <div class="mt-2">
            <button class="btn btn-sm btn-outline-primary me-2" onclick="goToStep(4)">
                <i class="bi bi-arrow-right"></i>
                前往模板管理
            </button>
            <button class="btn btn-sm btn-link" onclick="dismissTemplateHint()" style="font-size: 0.8em;">
                不再显示
            </button>
        </div>
    `;
    
    document.body.appendChild(hintMessage);
    
    // 自动移除（如果用户没有手动关闭）
    setTimeout(() => {
        if (document.body.contains(hintMessage)) {
            hintMessage.remove();
        }
    }, 10000);
}

// 永久关闭模板提示
function dismissTemplateHint() {
    localStorage.setItem('templatePreviewHintShown', 'true');
    const hint = document.querySelector('.alert.position-fixed');
    if (hint) {
        hint.remove();
    }
}

// 在步骤2添加快速预览按钮
function addQuickPreviewButton() {
    const chartContainer = document.getElementById('chartContainer');
    if (!chartContainer || chartContainer.querySelector('.quick-preview-btn')) {
        return; // 已存在或容器不存在
    }
    
    const previewBtn = document.createElement('div');
    previewBtn.className = 'quick-preview-btn position-absolute';
    previewBtn.style.cssText = 'top: 10px; right: 10px; z-index: 10;';
    previewBtn.innerHTML = `
        <button class="btn btn-sm btn-outline-primary" onclick="showQuickPreview()" title="在模板中预览">
            <i class="bi bi-eye"></i>
            模板预览
        </button>
    `;
    
    chartContainer.style.position = 'relative';
    chartContainer.appendChild(previewBtn);
}

// 快速预览功能
function showQuickPreview() {
    const modal = new bootstrap.Modal(document.getElementById('layoutPreviewModal'));
    const preview = document.getElementById('fullLayoutPreview');
    
    const width = 600;
    const height = 400;
    
    preview.innerHTML = `
        <div class="quick-preview-container">
            <h6 class="mb-3">
                <i class="bi bi-eye"></i>
                当前图表在模板中的预览效果
            </h6>
            <div class="layout-container" style="width: ${width}px; height: ${height}px; margin: 0 auto; border: 2px solid #dee2e6; border-radius: 8px; position: relative; background: #fff; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <div class="chart-preview" style="position: absolute; top: 20px; left: 20px; right: 20px; bottom: 20px; border: 3px solid #28a745; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(40, 167, 69, 0.05);">
                    <i class="bi bi-graph-up" style="font-size: 48px; color: #28a745; margin-bottom: 16px;"></i>
                    <h5 style="color: #28a745; margin-bottom: 8px;">${appState.chartConfig.title || '您的图表'}</h5>
                    <p style="color: #6c757d; margin: 0; text-align: center;">
                        类型: ${getChartTypeName(appState.chartConfig.type)}<br>
                        <span class="badge bg-success">已生成</span>
                    </p>
                </div>
            </div>
            <div class="mt-3 text-center">
                <p class="text-muted mb-2">
                    <i class="bi bi-info-circle"></i>
                    这是您的图表在模板中的实际效果预览
                </p>
                <button class="btn btn-primary" onclick="goToTemplateStep()">
                    <i class="bi bi-save"></i>
                    保存为模板
                </button>
            </div>
        </div>
    `;
    
    modal.show();
}

// 跳转到模板步骤
function goToTemplateStep() {
    const modal = bootstrap.Modal.getInstance(document.getElementById('layoutPreviewModal'));
    modal.hide();
    goToStep(4);
}

// 导出全局函数供其他模块使用
window.appState = appState;
window.showSuccessMessage = showSuccessMessage;
window.showErrorMessage = showErrorMessage;
window.showInfoMessage = showInfoMessage;
window.previewTemplate = previewTemplate;
window.applyTemplate = applyTemplate;
window.deleteTemplate = deleteTemplate;
window.duplicateTemplate = duplicateTemplate;
window.exportTemplates = exportTemplates;
window.previewCurrentLayout = previewCurrentLayout;
window.dismissTemplateHint = dismissTemplateHint;
window.showQuickPreview = showQuickPreview;
window.goToTemplateStep = goToTemplateStep;
window.removeChart = removeChart;
window.addNewChart = addNewChart;
window.duplicateChart = duplicateChart;
window.deleteChart = deleteChart;

// =============================================
// 新增：布局设计功能
// =============================================

// 初始化布局设计功能
function initializeLayoutDesign() {
    console.log('开始初始化布局设计'); // 调试信息
    
    const chartCountInput = document.getElementById('chartCount');
    const applyCountBtn = document.getElementById('applyChartCount');
    const canvasWidthInput = document.getElementById('canvasWidth');
    const canvasHeightInput = document.getElementById('canvasHeight');
    const resetLayoutBtn = document.getElementById('resetLayout');
    const confirmLayoutBtn = document.getElementById('confirmLayout');
    const importLayoutBtn = document.getElementById('importLayoutTemplate');
    
    // 检查关键元素是否存在
    if (!chartCountInput || !canvasWidthInput || !canvasHeightInput) {
        console.error('关键DOM元素未找到，稍后重试');
        setTimeout(initializeLayoutDesign, 200);
        return;
    }
    
    if (chartCountInput) chartCountInput.addEventListener('input', updateChartCountBadge);
    if (applyCountBtn) applyCountBtn.addEventListener('click', applyChartCount);
    if (canvasWidthInput) canvasWidthInput.addEventListener('input', updateLayoutDesigner);
    if (canvasHeightInput) canvasHeightInput.addEventListener('input', updateLayoutDesigner);
    if (resetLayoutBtn) resetLayoutBtn.addEventListener('click', resetLayout);
    if (confirmLayoutBtn) confirmLayoutBtn.addEventListener('click', confirmLayout);
    if (importLayoutBtn) importLayoutBtn.addEventListener('click', importLayoutTemplate);
    
    // 初始化布局模板点击事件
    initializeLayoutTemplates();
    
    // 确保状态正确初始化
    if (!appState.layoutConfig || !appState.layoutConfig.charts) {
        appState.layoutConfig = {
            width: 1200,
            height: 800,
            chartCount: 1,
            charts: []
        };
    }
    
    // 初始化默认布局（单图表）
    console.log('应用默认单图表布局');
    applyLayoutTemplate('single');
    
    // 初始化布局设计器
    updateLayoutDesigner();
    
    console.log('布局设计初始化完成，当前layoutConfig:', appState.layoutConfig);
}

// 初始化布局模板
function initializeLayoutTemplates() {
    const templates = document.querySelectorAll('.layout-template');
    templates.forEach(template => {
        template.addEventListener('click', function() {
            const layout = this.dataset.layout;
            applyLayoutTemplate(layout);
            
            // 更新选中状态
            templates.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

// 应用布局模板
function applyLayoutTemplate(layout) {
    const chartCountInput = document.getElementById('chartCount');
    
    // 根据布局类型设置图表数量，但不触发递归调用
    switch (layout) {
        case 'single':
            chartCountInput.value = 1;
            break;
        case 'horizontal':
        case 'vertical':
            chartCountInput.value = 2;
            break;
        case 'grid':
            chartCountInput.value = 4;
            break;
    }
    
    // 更新状态但不递归调用
    appState.layoutConfig.chartCount = parseInt(chartCountInput.value);
    updateChartCountBadge();
    
    // 直接生成布局
    generateLayoutByTemplate(layout);
}

// 根据模板生成布局
function generateLayoutByTemplate(layout) {
    const width = parseInt(document.getElementById('canvasWidth').value);
    const height = parseInt(document.getElementById('canvasHeight').value);
    const chartCount = parseInt(document.getElementById('chartCount').value);
    
    appState.layoutConfig.charts = [];
    
    switch (layout) {
        case 'single':
            appState.layoutConfig.charts.push({
                id: 1,
                x: 50,
                y: 50,
                width: width - 100,
                height: height - 100,
                title: '图表 1',
                configured: false
            });
            break;
            
        case 'horizontal':
            const halfWidth = (width - 150) / 2;
            for (let i = 0; i < Math.min(chartCount, 2); i++) {
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50 + i * (halfWidth + 50),
                    y: 50,
                    width: halfWidth,
                    height: height - 100,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            break;
            
        case 'vertical':
            const halfHeight = (height - 150) / 2;
            for (let i = 0; i < Math.min(chartCount, 2); i++) {
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50,
                    y: 50 + i * (halfHeight + 50),
                    width: width - 100,
                    height: halfHeight,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            break;
            
        case 'three-charts':
            // 3个图表：上面1个大的，下面2个小的
            const topChartWidth = width - 100;
            const topChartHeight = (height - 150) * 0.6;
            const bottomChartWidth = (width - 150) / 2;
            const bottomChartHeight = (height - 150) * 0.4;
            
            // 上方图表
            appState.layoutConfig.charts.push({
                id: 1,
                x: 50,
                y: 50,
                width: topChartWidth,
                height: topChartHeight,
                title: '图表 1',
                configured: false
            });
            
            // 下方两个图表
            for (let i = 0; i < 2; i++) {
                appState.layoutConfig.charts.push({
                    id: i + 2,
                    x: 50 + i * (bottomChartWidth + 50),
                    y: 50 + topChartHeight + 50,
                    width: bottomChartWidth,
                    height: bottomChartHeight,
                    title: `图表 ${i + 2}`,
                    configured: false
                });
            }
            break;
            
        case 'grid':
            const quarterWidth = (width - 200) / 2;
            const quarterHeight = (height - 200) / 2;
            
            for (let i = 0; i < Math.min(chartCount, 4); i++) {
                const row = Math.floor(i / 2);
                const col = i % 2;
                
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50 + col * (quarterWidth + 50),
                    y: 50 + row * (quarterHeight + 50),
                    width: quarterWidth,
                    height: quarterHeight,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            break;
            
        case 'five-charts':
            // 5个图表：上面2个，中间1个大的，下面2个
            const topBottomWidth = (width - 150) / 2;
            const topBottomHeight = (height - 200) * 0.3;
            const middleWidth = width - 100;
            const middleHeight = (height - 200) * 0.4;
            
            // 上方两个图表
            for (let i = 0; i < 2; i++) {
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50 + i * (topBottomWidth + 50),
                    y: 50,
                    width: topBottomWidth,
                    height: topBottomHeight,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            
            // 中间图表
            appState.layoutConfig.charts.push({
                id: 3,
                x: 50,
                y: 50 + topBottomHeight + 25,
                width: middleWidth,
                height: middleHeight,
                title: '图表 3',
                configured: false
            });
            
            // 下方两个图表
            for (let i = 0; i < 2; i++) {
                appState.layoutConfig.charts.push({
                    id: i + 4,
                    x: 50 + i * (topBottomWidth + 50),
                    y: 50 + topBottomHeight + middleHeight + 50,
                    width: topBottomWidth,
                    height: topBottomHeight,
                    title: `图表 ${i + 4}`,
                    configured: false
                });
            }
            break;
            
        case 'six-charts':
            // 6个图表：3x2网格
            const sixChartWidth = (width - 200) / 3;
            const sixChartHeight = (height - 150) / 2;
            
            for (let i = 0; i < 6; i++) {
                const row = Math.floor(i / 3);
                const col = i % 3;
                
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50 + col * (sixChartWidth + 25),
                    y: 50 + row * (sixChartHeight + 50),
                    width: sixChartWidth,
                    height: sixChartHeight,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            break;
            
        default:
            // 通用布局：根据图表数量智能排列
            const cols = Math.ceil(Math.sqrt(chartCount));
            const rows = Math.ceil(chartCount / cols);
            const chartWidth = (width - 50 * (cols + 1)) / cols;
            const chartHeight = (height - 50 * (rows + 1)) / rows;
            
            for (let i = 0; i < chartCount; i++) {
                const row = Math.floor(i / cols);
                const col = i % cols;
                
                appState.layoutConfig.charts.push({
                    id: i + 1,
                    x: 50 + col * (chartWidth + 50),
                    y: 50 + row * (chartHeight + 50),
                    width: chartWidth,
                    height: chartHeight,
                    title: `图表 ${i + 1}`,
                    configured: false
                });
            }
            break;
    }
    
    updateLayoutDesigner();
}

// 更新图表数量徽章
function updateChartCountBadge() {
    const count = parseInt(document.getElementById('chartCount').value);
    const badge = document.getElementById('chartCountBadge');
    if (badge) {
        badge.textContent = `${count}个图表`;
    }
}

// 应用图表数量
function applyChartCount() {
    const count = parseInt(document.getElementById('chartCount').value);
    
    if (count < 1 || count > 6) {
        showErrorMessage('图表数量必须在1-6之间');
        return;
    }
    
    // 保存当前图表的配置（如果有的话）
    const currentCharts = appState.layoutConfig.charts || [];
    
    // 更新图表数量
    appState.layoutConfig.chartCount = count;
    
    // 调整图表配置数组
    if (currentCharts.length > count) {
        // 如果减少图表数量，保留前面的图表
        appState.layoutConfig.charts = currentCharts.slice(0, count);
    } else if (currentCharts.length < count) {
        // 如果增加图表数量，为新图表创建默认配置
        for (let i = currentCharts.length; i < count; i++) {
            currentCharts.push({
                id: `chart-${i}`,
                type: 'bar',
                title: `图表 ${i + 1}`,
                position: { x: 0, y: 0 },
                size: { width: 400, height: 300 }
            });
        }
        appState.layoutConfig.charts = currentCharts;
    }
    
    // 根据数量生成默认布局
    let layout = 'single';
    if (count === 1) {
        layout = 'single';
    } else if (count === 2) {
        layout = 'horizontal';
    } else if (count === 3) {
        layout = 'three-charts';
    } else if (count === 4) {
        layout = 'grid';
    } else if (count === 5) {
        layout = 'five-charts';
    } else if (count === 6) {
        layout = 'six-charts';
    }
    
    // 直接调用生成布局函数，避免递归
    generateLayoutByTemplate(layout);
    updateChartCountBadge();
    
    // 更新第三步的图表选择器
    if (currentStep >= 3) {
        updateChartSelector();
    }
    
    showSuccessMessage(`已设置为 ${count} 个图表`);
}

// 更新布局设计器
function updateLayoutDesigner() {
    console.log('开始更新布局设计器');
    const designer = document.getElementById('layoutDesigner');
    if (!designer) {
        console.error('layoutDesigner 元素未找到');
        return;
    }
    
    const width = parseInt(document.getElementById('canvasWidth').value) || 1200;
    const height = parseInt(document.getElementById('canvasHeight').value) || 800;
    
    console.log('画布尺寸:', { width, height });
    console.log('当前 charts:', appState.layoutConfig.charts);
    
    // 计算缩放比例以适应设计器容器
    const containerWidth = designer.offsetWidth || 400;
    const containerHeight = 300;
    const scaleX = containerWidth / width;
    const scaleY = containerHeight / height;
    const scale = Math.min(scaleX, scaleY, 0.5);
    
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    
    console.log('缩放信息:', { containerWidth, scale, scaledWidth, scaledHeight });
    
    // 更新状态
    appState.layoutConfig.width = width;
    appState.layoutConfig.height = height;
    
    let chartsHtml = '';
    if (appState.layoutConfig.charts && appState.layoutConfig.charts.length > 0) {
        chartsHtml = appState.layoutConfig.charts.map((chart, index) => `
            <div class="layout-chart" 
                 data-chart-id="${chart.id}"
                 data-chart-index="${index}"
                 style="position: absolute; 
                        left: ${chart.x * scale}px; 
                        top: ${chart.y * scale}px; 
                        width: ${chart.width * scale}px; 
                        height: ${chart.height * scale}px; 
                        border: 2px solid #0d6efd; 
                        border-radius: 4px; 
                        background: rgba(13, 110, 253, 0.1);
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        cursor: move;
                        font-size: ${Math.max(10, 12 * scale)}px;">
                <div class="chart-info-panel">
                    位置: (${Math.round(chart.x)}, ${Math.round(chart.y)}) | 大小: ${Math.round(chart.width)} × ${Math.round(chart.height)}
                </div>
                <div class="chart-toolbar">
                    <button type="button" onclick="event.stopPropagation(); duplicateChart(${index})" title="复制图表">📋</button>
                    <button type="button" onclick="event.stopPropagation(); deleteChart(${index})" title="删除图表">🗑️</button>
                </div>
                <div class="resize-handle nw" data-direction="nw"></div>
                <div class="resize-handle ne" data-direction="ne"></div>
                <div class="resize-handle sw" data-direction="sw"></div>
                <div class="resize-handle se" data-direction="se"></div>
                <i class="bi bi-graph-up" style="color: #0d6efd; margin-bottom: 4px;"></i>
                <span style="color: #0d6efd; font-weight: 500;">${chart.title}</span>
            </div>
        `).join('');
    } else {
        console.warn('没有 charts 数据');
    }
    
    designer.innerHTML = `
        <div class="canvas-container" style="width: ${scaledWidth}px; height: ${scaledHeight}px; border: 2px solid #dee2e6; border-radius: 8px; position: relative; background: #f8f9fa; margin: 0 auto;">
            ${chartsHtml}
        </div>
    `;
    
    console.log('布局设计器更新完成');
    
    // 重新初始化拖拽功能
    initializeChartDragging();
    
    // 添加键盘快捷键支持
    initializeKeyboardShortcuts();
}

// 初始化键盘快捷键
function initializeKeyboardShortcuts() {
    // 移除之前的事件监听器
    document.removeEventListener('keydown', handleKeyboardShortcuts);
    
    // 只在第二步启用快捷键
    if (currentStep === 2) {
        document.addEventListener('keydown', handleKeyboardShortcuts);
    }
}

// 处理键盘快捷键
function handleKeyboardShortcuts(e) {
    // 如果在输入框中，不处理快捷键
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
    }
    
    const selectedChart = document.querySelector('.layout-chart.selected');
    
    console.log('键盘事件:', e.key, '选中图表:', selectedChart); // 调试信息
    
    switch (e.key) {
        case 'Delete':
        case 'Backspace':
            if (selectedChart) {
                e.preventDefault();
                const index = parseInt(selectedChart.dataset.chartIndex);
                console.log('删除图表索引:', index); // 调试信息
                if (!isNaN(index)) {
                    deleteChart(index);
                }
            } else {
                console.log('没有选中的图表'); // 调试信息
            }
            break;
        case 'c':
        case 'C':
            if ((e.ctrlKey || e.metaKey) && selectedChart) {
                e.preventDefault();
                const index = parseInt(selectedChart.dataset.chartIndex);
                if (!isNaN(index)) {
                    duplicateChart(index);
                }
            }
            break;
        case 'ArrowUp':
            if (selectedChart) {
                e.preventDefault();
                moveSelectedChart(0, -10);
            }
            break;
        case 'ArrowDown':
            if (selectedChart) {
                e.preventDefault();
                moveSelectedChart(0, 10);
            }
            break;
        case 'ArrowLeft':
            if (selectedChart) {
                e.preventDefault();
                moveSelectedChart(-10, 0);
            }
            break;
        case 'ArrowRight':
            if (selectedChart) {
                e.preventDefault();
                moveSelectedChart(10, 0);
            }
            break;
    }
}

// 移动选中的图表
function moveSelectedChart(deltaX, deltaY) {
    const selectedChart = document.querySelector('.layout-chart.selected');
    if (!selectedChart) return;
    
    const container = selectedChart.parentElement;
    const currentX = parseInt(selectedChart.style.left);
    const currentY = parseInt(selectedChart.style.top);
    
    const newX = Math.max(0, Math.min(currentX + deltaX, container.offsetWidth - selectedChart.offsetWidth));
    const newY = Math.max(0, Math.min(currentY + deltaY, container.offsetHeight - selectedChart.offsetHeight));
    
    selectedChart.style.left = newX + 'px';
    selectedChart.style.top = newY + 'px';
    
    updateChartInfoPanel(selectedChart);
    updateChartPosition(selectedChart);
}

// 初始化图表拖拽功能
function initializeChartDragging() {
    const charts = document.querySelectorAll('.layout-chart');
    charts.forEach(chart => {
        // 移动事件
        chart.addEventListener('mousedown', startDragging);
        
        // 调整大小事件
        const resizeHandles = chart.querySelectorAll('.resize-handle');
        resizeHandles.forEach(handle => {
            handle.addEventListener('mousedown', startResizing);
        });
        
        // 选择事件
        chart.addEventListener('click', selectChart);
    });
}

// 选择图表
function selectChart(e) {
    e.stopPropagation();
    
    // 移除所有选中状态
    document.querySelectorAll('.layout-chart').forEach(c => {
        c.classList.remove('selected');
    });
    
    // 添加选中状态
    e.currentTarget.classList.add('selected');
}

// 开始拖拽移动
function startDragging(e) {
    // 如果点击的是调整大小手柄或工具栏按钮，则不执行移动
    if (e.target.classList.contains('resize-handle') || 
        e.target.closest('.chart-toolbar')) {
        return;
    }
    
    e.preventDefault();
    e.stopPropagation();
    
    const chart = e.currentTarget;
    
    // 先选中图表
    selectChart(e);
    
    const container = chart.parentElement;
    const containerRect = container.getBoundingClientRect();
    const chartRect = chart.getBoundingClientRect();
    
    chart.classList.add('dragging');
    
    const offsetX = e.clientX - chartRect.left;
    const offsetY = e.clientY - chartRect.top;
    
    const mouseMoveHandler = (e) => {
        const newX = e.clientX - containerRect.left - offsetX;
        const newY = e.clientY - containerRect.top - offsetY;
        
        // 限制在容器内
        const maxX = container.offsetWidth - chart.offsetWidth;
        const maxY = container.offsetHeight - chart.offsetHeight;
        
        const constrainedX = Math.max(0, Math.min(newX, maxX));
        const constrainedY = Math.max(0, Math.min(newY, maxY));
        
        chart.style.left = constrainedX + 'px';
        chart.style.top = constrainedY + 'px';
        
        // 更新信息面板
        updateChartInfoPanel(chart);
    };
    
    const mouseUpHandler = () => {
        chart.classList.remove('dragging');
        document.removeEventListener('mousemove', mouseMoveHandler);
        document.removeEventListener('mouseup', mouseUpHandler);
        updateChartPosition(chart);
    };
    
    document.addEventListener('mousemove', mouseMoveHandler);
    document.addEventListener('mouseup', mouseUpHandler);
}

// 开始调整大小
function startResizing(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const handle = e.target;
    const chart = handle.parentElement;
    const container = chart.parentElement;
    const containerRect = container.getBoundingClientRect();
    const direction = handle.dataset.direction;
    
    const startX = e.clientX;
    const startY = e.clientY;
    const startRect = chart.getBoundingClientRect();
    const startLeft = parseInt(chart.style.left) || 0;
    const startTop = parseInt(chart.style.top) || 0;
    const startWidth = chart.offsetWidth;
    const startHeight = chart.offsetHeight;
    
    chart.classList.add('resizing');
    
    const mouseMoveHandler = (e) => {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        
        let newLeft = startLeft;
        let newTop = startTop;
        let newWidth = startWidth;
        let newHeight = startHeight;
        
        // 最小尺寸限制
        const minWidth = 80;
        const minHeight = 60;
        
        switch (direction) {
            case 'nw':
                newLeft = startLeft + dx;
                newTop = startTop + dy;
                newWidth = startWidth - dx;
                newHeight = startHeight - dy;
                break;
            case 'ne':
                newTop = startTop + dy;
                newWidth = startWidth + dx;
                newHeight = startHeight - dy;
                break;
            case 'sw':
                newLeft = startLeft + dx;
                newWidth = startWidth - dx;
                newHeight = startHeight + dy;
                break;
            case 'se':
                newWidth = startWidth + dx;
                newHeight = startHeight + dy;
                break;
        }
        
        // 应用尺寸限制
        if (newWidth < minWidth) {
            if (direction.includes('w')) {
                newLeft = startLeft + startWidth - minWidth;
            }
            newWidth = minWidth;
        }
        
        if (newHeight < minHeight) {
            if (direction.includes('n')) {
                newTop = startTop + startHeight - minHeight;
            }
            newHeight = minHeight;
        }
        
        // 边界限制
        newLeft = Math.max(0, Math.min(newLeft, container.offsetWidth - newWidth));
        newTop = Math.max(0, Math.min(newTop, container.offsetHeight - newHeight));
        
        // 应用样式
        chart.style.left = newLeft + 'px';
        chart.style.top = newTop + 'px';
        chart.style.width = newWidth + 'px';
        chart.style.height = newHeight + 'px';
        
        // 更新信息面板
        updateChartInfoPanel(chart);
    };
    
    const mouseUpHandler = () => {
        chart.classList.remove('resizing');
        document.removeEventListener('mousemove', mouseMoveHandler);
        document.removeEventListener('mouseup', mouseUpHandler);
        updateChartPosition(chart);
    };
    
    document.addEventListener('mousemove', mouseMoveHandler);
    document.addEventListener('mouseup', mouseUpHandler);
}

// 更新图表信息面板
function updateChartInfoPanel(chart) {
    const infoPanel = chart.querySelector('.chart-info-panel');
    if (infoPanel) {
        const designer = document.getElementById('layoutDesigner');
        const container = designer.querySelector('.canvas-container');
        const containerWidth = parseInt(document.getElementById('canvasWidth').value) || 1200;
        const containerHeight = parseInt(document.getElementById('canvasHeight').value) || 800;
        const scale = Math.min(container.offsetWidth / containerWidth, 300 / containerHeight, 0.5);
        
        const actualX = Math.round(parseInt(chart.style.left) / scale);
        const actualY = Math.round(parseInt(chart.style.top) / scale);
        const actualWidth = Math.round(chart.offsetWidth / scale);
        const actualHeight = Math.round(chart.offsetHeight / scale);
        
        infoPanel.textContent = `位置: (${actualX}, ${actualY}) | 大小: ${actualWidth} × ${actualHeight}`;
    }
}

// 复制图表
function duplicateChart(index) {
    if (!appState.layoutConfig || !appState.layoutConfig.charts || !appState.layoutConfig.charts[index]) {
        showErrorMessage('要复制的图表不存在');
        return;
    }
    
    // 检查图表数量限制
    if (appState.layoutConfig.charts.length >= 6) {
        showErrorMessage('最多只能创建6个图表，无法继续复制');
        return;
    }
    
    const originalChart = appState.layoutConfig.charts[index];
    const chartTitle = originalChart.title || `图表 ${index + 1}`;
    
    // 创建新图表
    const newChart = {
        ...originalChart,
        id: Date.now(),
        title: `${chartTitle} 副本`,
        x: Math.min(originalChart.x + 50, parseInt(document.getElementById('canvasWidth').value) - 200),
        y: Math.min(originalChart.y + 50, parseInt(document.getElementById('canvasHeight').value) - 200)
    };
    
    // 如果复制的是已配置的图表，也复制配置
    if (originalChart.config) {
        newChart.config = { ...originalChart.config };
        if (newChart.config.title) {
            newChart.config.title = `${newChart.config.title} 副本`;
        }
    }
    
    appState.layoutConfig.charts.push(newChart);
    appState.layoutConfig.chartCount = appState.layoutConfig.charts.length;
    
    // 重新分配图表ID
    appState.layoutConfig.charts.forEach((chart, i) => {
        chart.id = i + 1;
    });
    
    // 更新界面
    document.getElementById('chartCount').value = appState.layoutConfig.chartCount;
    updateLayoutDesigner();
    updateChartCountBadge();
    updateChartSelector();
    
    // 如果在第三步，选择新创建的图表
    if (currentStep >= 3) {
        const selector = document.getElementById('currentChartSelector');
        if (selector) {
            selector.value = (appState.layoutConfig.charts.length - 1).toString();
            onChartSelectorChange();
        }
    }
    
    const configStatus = originalChart.config ? '（包含配置）' : '（仅复制布局）';
    showSuccessMessage(`图表"${chartTitle}"已复制${configStatus}，当前共有${appState.layoutConfig.chartCount}个图表`);
}

// 删除图表
function deleteChart(index) {
    if (!appState.layoutConfig || !appState.layoutConfig.charts || !appState.layoutConfig.charts[index]) {
        showErrorMessage('要删除的图表不存在');
        return;
    }
    
    if (appState.layoutConfig.charts.length <= 1) {
        showErrorMessage('至少需要保留一个图表，无法删除最后一个图表');
        return;
    }
    
    const chartToDelete = appState.layoutConfig.charts[index];
    const chartTitle = chartToDelete.title || `图表 ${index + 1}`;
    
    // 使用更友好的确认对话框
    const isConfigured = chartToDelete.config ? '（已配置）' : '（未配置）';
    const confirmMessage = `确定要删除"${chartTitle}"${isConfigured}吗？\n\n删除后将无法恢复。`;
    
    if (confirm(confirmMessage)) {
        // 获取当前选中的图表索引
        const currentSelectedIndex = getCurrentChartIndex();
        
        // 删除图表
        appState.layoutConfig.charts.splice(index, 1);
        appState.layoutConfig.chartCount = appState.layoutConfig.charts.length;
        
        // 重新分配图表ID和标题
        appState.layoutConfig.charts.forEach((chart, i) => {
            chart.id = i + 1;
            if (!chart.config || !chart.config.title) {
                chart.title = `图表 ${i + 1}`;
            }
        });
        
        // 更新界面
        document.getElementById('chartCount').value = appState.layoutConfig.chartCount;
        updateLayoutDesigner();
        updateChartCountBadge();
        
        // 智能选择下一个图表
        let newSelectedIndex = 0;
        if (currentSelectedIndex === index) {
            // 如果删除的是当前选中的图表
            if (index >= appState.layoutConfig.charts.length) {
                // 如果删除的是最后一个，选择新的最后一个
                newSelectedIndex = appState.layoutConfig.charts.length - 1;
            } else {
                // 否则选择原位置的图表
                newSelectedIndex = index;
            }
        } else if (currentSelectedIndex > index) {
            // 如果当前选中的图表在删除图表之后，索引需要减1
            newSelectedIndex = currentSelectedIndex - 1;
        } else {
            // 如果当前选中的图表在删除图表之前，保持原索引
            newSelectedIndex = currentSelectedIndex;
        }
        
        // 更新图表选择器并设置选中状态
        updateChartSelector();
        
        // 如果在第三步，设置正确的选中图表
        if (currentStep >= 3) {
            const selector = document.getElementById('currentChartSelector');
            if (selector) {
                selector.value = newSelectedIndex.toString();
                onChartSelectorChange();
            }
        }
        
        showSuccessMessage(`图表"${chartTitle}"已删除，当前还有${appState.layoutConfig.chartCount}个图表`);
    }
}

// 更新图表位置数据
function updateChartPosition(chartElement) {
    const chartIndex = parseInt(chartElement.dataset.chartIndex);
    const designer = document.getElementById('layoutDesigner');
    const container = designer.querySelector('.canvas-container');
    const containerWidth = parseInt(document.getElementById('canvasWidth').value) || 1200;
    const containerHeight = parseInt(document.getElementById('canvasHeight').value) || 800;
    const scale = Math.min(container.offsetWidth / containerWidth, 300 / containerHeight, 0.5);
    
    const chart = appState.layoutConfig.charts[chartIndex];
    if (chart) {
        // 更新实际位置和大小（转换回原始比例）
        chart.x = Math.round(parseInt(chartElement.style.left) / scale);
        chart.y = Math.round(parseInt(chartElement.style.top) / scale);
        chart.width = Math.round(chartElement.offsetWidth / scale);
        chart.height = Math.round(chartElement.offsetHeight / scale);
        
        console.log(`更新图表 ${chartIndex} 位置:`, chart);
    }
}

// 重置布局
function resetLayout() {
    if (confirm('确定要重置布局吗？这将清除所有自定义位置。')) {
        const count = parseInt(document.getElementById('chartCount').value);
        applyChartCount();
    }
}

// 确认布局
function confirmLayout() {
    console.log('确认布局 - 当前layoutConfig:', appState.layoutConfig); // 调试信息
    
    // 确保布局配置已经初始化
    if (!appState.layoutConfig) {
        console.log('layoutConfig 不存在，重新初始化');
        appState.layoutConfig = {
            width: 1200,
            height: 800,
            chartCount: 1,
            charts: []
        };
    }
    
    // 如果charts数组为空，创建一个默认的单图表布局
    if (!appState.layoutConfig.charts || appState.layoutConfig.charts.length === 0) {
        console.log('charts数组为空，创建默认布局');
        const width = parseInt(document.getElementById('canvasWidth').value) || 1200;
        const height = parseInt(document.getElementById('canvasHeight').value) || 800;
        
        appState.layoutConfig.charts = [{
            id: 1,
            x: 50,
            y: 50,
            width: width - 100,
            height: height - 100,
            title: '图表 1',
            configured: false
        }];
        appState.layoutConfig.chartCount = 1;
        appState.layoutConfig.width = width;
        appState.layoutConfig.height = height;
    }
    
    console.log('最终layoutConfig:', appState.layoutConfig);
    
    // 更新图表选择器
    updateChartSelector();
    
    // 更新步骤3中的模板预览框
    updateTemplatePreviewBox();
    
    // 启用下一步
    enableNextStep();
    showSuccessMessage('布局设计完成！请配置各个图表。');
}

// 更新图表选择器
function updateChartSelector() {
    const selector = document.getElementById('currentChartSelector');
    if (!selector) {
        console.warn('图表选择器元素未找到');
        return;
    }
    
    // 保存当前选中的值
    const currentValue = selector.value;
    
    // 清空现有选项
    selector.innerHTML = '';
    
    // 确保有图表配置
    if (!appState.layoutConfig) {
        appState.layoutConfig = { charts: [] };
    }
    
    if (!appState.layoutConfig.charts) {
        appState.layoutConfig.charts = [];
    }
    
    // 如果没有图表，创建默认图表
    if (appState.layoutConfig.charts.length === 0) {
        const chartCount = parseInt(document.getElementById('chartCount')?.value) || 1;
        for (let i = 0; i < chartCount; i++) {
            appState.layoutConfig.charts.push({
                id: `chart-${i}`,
                type: 'bar',
                title: `图表 ${i + 1}`,
                position: { x: 0, y: 0 },
                size: { width: 400, height: 300 },
                x: (i % 2) * 500,
                y: Math.floor(i / 2) * 350,
                width: 400,
                height: 300
            });
        }
    }
    
    // 添加选项
    appState.layoutConfig.charts.forEach((chart, index) => {
        const option = document.createElement('option');
        option.value = index;
        
        // 获取图表类型显示名称
        let chartTypeName = '未配置';
        if (chart.config && chart.config.type) {
            chartTypeName = getChartTypeName(chart.config.type);
        }
        
        option.textContent = `${chart.title || `图表 ${index + 1}`} [${chartTypeName}] (${chart.width || 400}×${chart.height || 300})`;
        selector.appendChild(option);
    });
    
    // 恢复选中状态，如果之前的值无效则选择第一个
    if (currentValue !== '' && parseInt(currentValue) < appState.layoutConfig.charts.length) {
        selector.value = currentValue;
    } else if (appState.layoutConfig.charts.length > 0) {
        selector.value = '0';
    }
    
    // 添加选择器的change事件监听
    selector.removeEventListener('change', onChartSelectorChange);
    selector.addEventListener('change', onChartSelectorChange);
    
    // 触发change事件以更新配置显示
    if (appState.layoutConfig.charts.length > 0) {
        onChartSelectorChange();
    }
    
    console.log('图表选择器已更新，共', appState.layoutConfig.charts.length, '个图表');
}

// 图表选择器变化事件
function onChartSelectorChange() {
    const index = getCurrentChartIndex();
    if (!appState.layoutConfig || !appState.layoutConfig.charts) {
        console.warn('没有可用的图表配置');
        return;
    }
    
    const chart = appState.layoutConfig.charts[index];
    if (!chart) {
        console.warn('找不到图表配置:', index);
        return;
    }
    
    console.log('切换到图表', index, '配置:', chart);
    
    // 更新当前图表配置显示
    if (chart.config) {
        // 如果图表已经配置过，显示配置信息
        document.getElementById('chartType').value = chart.config.type || 'bar';
        document.getElementById('chartTitle').value = chart.config.title || chart.title;
        
        // 更新字段选择
        if (chart.config.xAxis) document.getElementById('xAxis').value = chart.config.xAxis;
        if (chart.config.yAxis) document.getElementById('yAxis').value = chart.config.yAxis;
        if (chart.config.dataField) document.getElementById('dataField').value = chart.config.dataField;
        if (chart.config.labelField) document.getElementById('labelField').value = chart.config.labelField;
        if (chart.config.aggregationType) document.getElementById('aggregationType').value = chart.config.aggregationType;
        
        // 更新颜色方案
        if (chart.config.colorScheme) {
            const colorRadio = document.querySelector(`input[name="colorScheme"][value="${chart.config.colorScheme}"]`);
            if (colorRadio) colorRadio.checked = true;
        }
        
        if (chart.config.primaryColor) {
            document.getElementById('primaryColor').value = chart.config.primaryColor;
        }
        
        // 触发图表类型变化事件
        handleChartTypeChange();
        handleColorSchemeChange();
    } else {
        // 如果是新图表，使用默认配置
        document.getElementById('chartType').value = 'bar';
        document.getElementById('chartTitle').value = chart.title || `图表 ${index + 1}`;
        
        // 触发图表类型变化事件
        handleChartTypeChange();
    }
    
    // 更新模板预览框
    updateTemplatePreviewBox();
}

// 获取当前选中的图表索引
function getCurrentChartIndex() {
    const selector = document.getElementById('currentChartSelector');
    if (!selector) return 0;
    return parseInt(selector.value) || 0;
}

// 更新步骤3中的模板预览框
function updateTemplatePreviewBox() {
    const previewBox = document.getElementById('templatePreviewBox');
    if (!previewBox || !appState.layoutConfig) return;
    
    const { width, height } = appState.layoutConfig;
    const scale = Math.min(300 / width, 200 / height); // 增加预览尺寸
    const currentChartIndex = getCurrentChartIndex();
    
    let chartsHtml = '';
    if (appState.layoutConfig.charts) {
        chartsHtml = appState.layoutConfig.charts.map((chart, index) => {
            const scaledX = chart.x * scale;
            const scaledY = chart.y * scale;
            const scaledWidth = chart.width * scale;
            const scaledHeight = chart.height * scale;
            
            const isConfigured = chart.configured;
            const isCurrent = index === currentChartIndex;
            
            let borderColor = '#6c757d';
            let backgroundColor = 'rgba(108, 117, 125, 0.1)';
            let borderStyle = 'dashed';
            let statusIcon = 'bi-graph-up';
            let statusText = '待配置';
            let chartContent = '';
            
            if (isConfigured) {
                borderColor = '#28a745';
                backgroundColor = 'rgba(40, 167, 69, 0.05)';
                borderStyle = 'solid';
                statusIcon = getChartTypeIcon(chart.config?.type || 'bar');
                statusText = getChartTypeName(chart.config?.type || 'bar');
                
                // 为已配置的图表创建简化的预览
                chartContent = createChartPreview(chart.config, scaledWidth, scaledHeight);
            }
            
            if (isCurrent) {
                borderColor = '#0d6efd';
                backgroundColor = 'rgba(13, 110, 253, 0.05)';
                borderStyle = 'solid';
            }
            
            return `
                <div class="preview-chart ${isCurrent ? 'current' : ''}" 
                     data-chart-index="${index}"
                     style="
                    position: absolute;
                    left: ${scaledX}px;
                    top: ${scaledY}px;
                    width: ${scaledWidth}px;
                    height: ${scaledHeight}px;
                    border: 2px ${borderStyle} ${borderColor};
                    border-radius: 6px;
                    background: ${backgroundColor};
                    cursor: pointer;
                    transition: all 0.3s ease;
                    overflow: hidden;
                ">
                    ${chartContent || `
                        <div style="
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            height: 100%;
                            color: ${borderColor};
                        ">
                            <i class="bi ${statusIcon}" style="font-size: ${Math.min(scaledWidth / 8, 20)}px;"></i>
                            <span style="margin-top: 4px; font-size: ${Math.min(scaledWidth / 15, 10)}px; text-align: center;">
                                ${chart.title}
                            </span>
                            <span style="font-size: ${Math.min(scaledWidth / 20, 8)}px; color: #6c757d;">
                                ${statusText}
                            </span>
                        </div>
                    `}
                    ${isConfigured ? '<span class="status-badge configured">✓</span>' : ''}
                    ${isCurrent ? '<span class="status-badge current">当前</span>' : ''}
                </div>
            `;
        }).join('');
    }
    
    previewBox.innerHTML = `
        <div class="template-layout-preview" style="
            width: ${width * scale}px;
            height: ${height * scale}px;
            border: 2px solid #dee2e6;
            border-radius: 8px;
            position: relative;
            margin: 0 auto;
            background: linear-gradient(45deg, #f8f9fa 25%, transparent 25%), 
                        linear-gradient(-45deg, #f8f9fa 25%, transparent 25%), 
                        linear-gradient(45deg, transparent 75%, #f8f9fa 75%), 
                        linear-gradient(-45deg, transparent 75%, #f8f9fa 75%);
            background-size: 20px 20px;
            background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
        ">
            ${chartsHtml}
        </div>
        <div class="mt-3 text-center">
            <small class="text-muted">
                <i class="bi bi-info-circle"></i>
                布局: ${width}×${height}px | 图表: ${appState.layoutConfig.charts.length}个 | 
                已配置: ${appState.layoutConfig.charts.filter(c => c.configured).length}个
            </small>
        </div>
    `;
    
    // 为预览图表添加点击事件
    previewBox.querySelectorAll('.preview-chart').forEach(chart => {
        chart.addEventListener('click', function() {
            const index = parseInt(this.dataset.chartIndex);
            const selector = document.getElementById('currentChartSelector');
            if (selector) {
                selector.value = index;
                onChartSelectorChange();
                // 更新预览以反映新的选择
                updateTemplatePreviewBox();
            }
        });
    });
}

// 获取图表类型对应的图标
function getChartTypeIcon(type) {
    const icons = {
        'bar': 'bi-bar-chart',
        'horizontalBar': 'bi-bar-chart-fill', // 条形图使用填充的条形图标
        'line': 'bi-graph-up',
        'area': 'bi-graph-up-arrow', // 面积图使用带箭头的图标
        'pie': 'bi-pie-chart',
        'scatter': 'bi-scatter-chart',
        'doughnut': 'bi-circle',
        'polarArea': 'bi-circle-half',
        'radar': 'bi-diagram-3',
        'table': 'bi-table'
    };
    return icons[type] || 'bi-graph-up';
}

// 创建图表预览
function createChartPreview(chartConfig, width, height) {
    if (!chartConfig || width < 60 || height < 40) {
        return null; // 太小无法预览
    }
    
    // 创建唯一的容器ID
    const containerId = 'preview_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    
    try {
        // 创建一个临时的ECharts容器，设置适当的尺寸
        const containerDiv = document.createElement('div');
        containerDiv.id = containerId;
        // 使用更精确的尺寸控制，确保容器与预期尺寸匹配
        containerDiv.style.cssText = 
            'width: ' + width + 'px; ' + 
            'height: ' + height + 'px; ' + 
            'visibility: hidden; ' + 
            'position: absolute; ' + 
            'top: -9999px; ' + 
            'left: -9999px; ' + 
            'box-sizing: border-box; ' + 
            'padding: 0; ' + 
            'margin: 0; ' + 
            'border: none; ' + 
            'background: white;';
        document.body.appendChild(containerDiv);
        
        // 根据图表配置生成ECharts选项
        let option = {};
        
        if (chartConfig.type === 'table') {
            // 表格类型特殊处理
            document.body.removeChild(containerDiv);
            return createTablePreview(chartConfig, width, height);
        } else {
            // 使用实际数据生成图表选项
            const chartData = prepareChartDataForPreview(chartConfig);
            option = generateEChartsOption(chartConfig, chartData);
            
            // 调整选项以适应预览尺寸
            option = adjustOptionForPreview(option, width, height);
        }
        
        // 初始化ECharts实例
        const chart = echarts.init(containerDiv);
        
        // 设置图表选项
        chart.setOption(option);
        
        // 强制重新绘制以确保正确渲染
        chart.resize();
        
        // 获取图表的Canvas元素
        const canvas = containerDiv.querySelector('canvas');
        let dataURL = '';
        
        if (canvas) {
            // 确保canvas尺寸正确
            const actualWidth = Math.floor(width);
            const actualHeight = Math.floor(height);
            
            if (canvas.width !== actualWidth || canvas.height !== actualHeight) {
                chart.resize({ width: actualWidth, height: actualHeight });
            }
            
            dataURL = canvas.toDataURL('image/png', 1.0); // 使用最高质量
        }
        
        // 清理临时容器
        chart.dispose();
        if (containerDiv.parentNode) {
            document.body.removeChild(containerDiv);
        }
        
        if (dataURL && dataURL !== 'data:,' && dataURL.length > 22) {
            return '<img src="' + dataURL + '" style="width: 100%; height: 100%; object-fit: contain; display: block;" alt="图表预览" />';
        } else {
            // 回退到简单预览
            return createSimpleChartPreview(chartConfig, width, height);
        }
        
    } catch (error) {
        console.warn('图表预览生成失败:', error);
        // 回退到简单预览
        return createSimpleChartPreview(chartConfig, width, height);
    }
}

// 为预览准备图表数据
function prepareChartDataForPreview(config) {
    if (!appState.data || appState.data.length === 0) {
        // 如果没有真实数据，生成示例数据
        return generateSampleDataForPreview(config);
    }
    
    // 临时保存原始数据
    const originalData = appState.data;
    
    // 使用真实数据但限制数量以提高预览性能
    const limitedData = appState.data.slice(0, Math.min(20, appState.data.length));
    
    // 临时替换数据
    appState.data = limitedData;
    
    try {
        // 调用原有的准备数据函数
        const result = prepareChartData(config);
        return result;
    } finally {
        // 恢复原始数据
        appState.data = originalData;
    }
}

// 生成示例数据
function generateSampleDataForPreview(config) {
    const sampleSize = 6;
    const labels = [];
    const data = [];
    
    for (let i = 0; i < sampleSize; i++) {
        labels.push('数据' + (i + 1));
        data.push(Math.floor(Math.random() * 100) + 10);
    }
    
    // 返回Chart.js格式的数据
    return {
        labels: labels,
        datasets: [{
            label: config.title || '数据系列',
            data: data,
            backgroundColor: config.primaryColor || '#0d6efd',
            borderColor: config.primaryColor || '#0d6efd'
        }]
    };
}

// 调整ECharts选项以适应预览
function adjustOptionForPreview(option, width, height) {
    if (!option) return option;
    
    // 调整字体大小
    const fontSize = Math.max(8, Math.min(width / 25, height / 20));
    
    // 调整标题
    if (option.title) {
        option.title.textStyle = option.title.textStyle || {};
        option.title.textStyle.fontSize = fontSize + 2;
        option.title.left = 'center';
        option.title.top = '5%';
    }
    
    // 调整图例
    if (option.legend) {
        option.legend.textStyle = option.legend.textStyle || {};
        option.legend.textStyle.fontSize = fontSize - 1;
        option.legend.itemWidth = Math.max(8, fontSize);
        option.legend.itemHeight = Math.max(6, fontSize - 2);
        if (width < 150) {
            option.legend.show = false; // 太小时隐藏图例
        }
    }
    
    // 调整坐标轴
    if (option.xAxis) {
        if (Array.isArray(option.xAxis)) {
            option.xAxis.forEach(function(axis) {
                if (axis.axisLabel) {
                    axis.axisLabel.fontSize = fontSize - 1;
                    axis.axisLabel.rotate = width < 120 ? 45 : 0;
                }
            });
        } else {
            option.xAxis.axisLabel = option.xAxis.axisLabel || {};
            option.xAxis.axisLabel.fontSize = fontSize - 1;
            option.xAxis.axisLabel.rotate = width < 120 ? 45 : 0;
        }
    }
    
    if (option.yAxis) {
        if (Array.isArray(option.yAxis)) {
            option.yAxis.forEach(function(axis) {
                if (axis.axisLabel) {
                    axis.axisLabel.fontSize = fontSize - 1;
                }
            });
        } else {
            option.yAxis.axisLabel = option.yAxis.axisLabel || {};
            option.yAxis.axisLabel.fontSize = fontSize - 1;
        }
    }
    
    // 调整网格
    option.grid = option.grid || {};
    option.grid.left = width < 100 ? '15%' : '10%';
    option.grid.right = width < 100 ? '15%' : '5%';
    option.grid.top = option.title ? '25%' : '15%';
    option.grid.bottom = width < 120 ? '25%' : '15%';
    
    // 调整系列样式
    if (option.series && Array.isArray(option.series)) {
        option.series.forEach(function(series) {
            if (series.label && series.label.show) {
                series.label.fontSize = fontSize - 2;
                if (width < 100 || height < 80) {
                    series.label.show = false; // 太小时隐藏标签
                }
            }
        });
    }
    
    return option;
}

// 创建简单图表预览（回退方案）
function createSimpleChartPreview(chartConfig, width, height) {
    const type = chartConfig.type;
    const title = chartConfig.title || '图表';
    const primaryColor = chartConfig.primaryColor || '#0d6efd';
    
    // 根据图表类型创建不同的预览
    let previewContent = '';
    
    switch (type) {
        case 'bar':
            previewContent = createBarChartPreview(width, height, primaryColor);
            break;
        case 'horizontalBar':
            previewContent = createHorizontalBarChartPreview(width, height, primaryColor);
            break;
        case 'line':
            previewContent = createLineChartPreview(width, height, primaryColor);
            break;
        case 'area':
            previewContent = createAreaChartPreview(width, height, primaryColor);
            break;
        case 'pie':
        case 'doughnut':
            previewContent = createPieChartPreview(width, height, primaryColor, type === 'doughnut');
            break;
        case 'scatter':
            previewContent = createScatterChartPreview(width, height, primaryColor);
            break;
        default:
            previewContent = createDefaultChartPreview(width, height, primaryColor, type);
    }
    
    return '<div style="width: 100%; height: 100%; display: flex; flex-direction: column; background: white; border-radius: 4px; overflow: hidden;">' +
        '<div style="padding: 4px 8px; background: linear-gradient(135deg, ' + primaryColor + '15, ' + primaryColor + '05); border-bottom: 1px solid ' + primaryColor + '30; font-size: ' + Math.min(width / 20, 8) + 'px; font-weight: 600; color: ' + primaryColor + '; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">' +
            title +
        '</div>' +
        '<div style="flex: 1; padding: 4px; display: flex; align-items: center; justify-content: center;">' +
            previewContent +
        '</div>' +
    '</div>';
}

// 创建表格预览
function createTablePreview(chartConfig, width, height) {
    const title = chartConfig.title || '数据表格';
    const primaryColor = chartConfig.primaryColor || '#0d6efd';
    
    // 简单的表格预览
    const tableContent = 
        '<div style="width: 100%; height: 100%; font-size: ' + Math.min(width / 30, 6) + 'px;">' +
            '<div style="display: flex; background: ' + primaryColor + '20; border-bottom: 1px solid ' + primaryColor + '40; padding: 2px 4px;">' +
                '<div style="flex: 1; font-weight: bold;">列1</div>' +
                '<div style="flex: 1; font-weight: bold;">列2</div>' +
            '</div>' +
            '<div style="display: flex; border-bottom: 1px solid #eee; padding: 1px 4px;"><div style="flex: 1;">数据</div><div style="flex: 1;">123</div></div>' +
            '<div style="display: flex; border-bottom: 1px solid #eee; padding: 1px 4px;"><div style="flex: 1;">数据</div><div style="flex: 1;">456</div></div>' +
            '<div style="display: flex; padding: 1px 4px;"><div style="flex: 1;">...</div><div style="flex: 1;">...</div></div>' +
        '</div>';
    
    return '<div style="width: 100%; height: 100%; display: flex; flex-direction: column; background: white; border-radius: 4px; overflow: hidden;">' +
        '<div style="padding: 4px 8px; background: linear-gradient(135deg, ' + primaryColor + '15, ' + primaryColor + '05); border-bottom: 1px solid ' + primaryColor + '30; font-size: ' + Math.min(width / 20, 8) + 'px; font-weight: 600; color: ' + primaryColor + '; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">' +
            title +
        '</div>' +
        '<div style="flex: 1; padding: 4px; overflow: hidden;">' +
            tableContent +
        '</div>' +
    '</div>';
}

// 创建柱状图预览
function createBarChartPreview(width, height, color) {
    const barCount = Math.min(5, Math.floor(width / 12));
    const maxBarHeight = height * 0.6;
    
    let bars = '';
    for (let i = 0; i < barCount; i++) {
        const barHeight = maxBarHeight * (0.3 + Math.random() * 0.7);
        const barWidth = Math.max(2, width / barCount * 0.6);
        const x = (width / barCount) * i + (width / barCount - barWidth) / 2;
        const y = height * 0.8 - barHeight;
        
        bars += 
            '<rect x="' + x + '" y="' + y + '" ' +
                  'width="' + barWidth + '" height="' + barHeight + '" ' +
                  'fill="' + color + '" opacity="' + (0.7 + i * 0.1) + '" ' +
                  'rx="1"/>';
    }
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            bars +
        '</svg>';
}

// 创建折线图预览
function createLineChartPreview(width, height, color) {
    const points = [];
    const pointCount = 6;
    const padding = width * 0.1;
    
    for (let i = 0; i < pointCount; i++) {
        const x = padding + (width - 2 * padding) * (i / (pointCount - 1));
        const y = height * 0.2 + Math.random() * height * 0.6;
        points.push(x + ',' + y);
    }
    
    let circles = '';
    points.forEach(function(point) {
        const coords = point.split(',');
        const x = coords[0];
        const y = coords[1];
        circles += '<circle cx="' + x + '" cy="' + y + '" r="2" fill="' + color + '"/>';
    });
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            '<polyline points="' + points.join(' ') + '" ' +
                      'fill="none" stroke="' + color + '" ' +
                      'stroke-width="2" opacity="0.8"/>' +
            circles +
        '</svg>';
}

// 创建饼图预览
function createPieChartPreview(width, height, color, isDoughnut) {
    if (isDoughnut === undefined) isDoughnut = false;
    
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.35;
    const innerRadius = isDoughnut ? radius * 0.5 : 0;
    
    const segments = [
        { angle: 120, color: color, opacity: 0.8 },
        { angle: 100, color: color, opacity: 0.6 },
        { angle: 80, color: color, opacity: 0.4 },
        { angle: 60, color: color, opacity: 0.7 }
    ];
    
    let currentAngle = 0;
    let paths = '';
    
    segments.forEach(function(segment) {
        const startAngle = currentAngle;
        const endAngle = currentAngle + segment.angle;
        currentAngle = endAngle;
        
        const startAngleRad = (startAngle - 90) * Math.PI / 180;
        const endAngleRad = (endAngle - 90) * Math.PI / 180;
        
        const x1 = centerX + radius * Math.cos(startAngleRad);
        const y1 = centerY + radius * Math.sin(startAngleRad);
        const x2 = centerX + radius * Math.cos(endAngleRad);
        const y2 = centerY + radius * Math.sin(endAngleRad);
        
        const largeArc = segment.angle > 180 ? 1 : 0;
        
        let path = 'M ' + centerX + ' ' + centerY + ' L ' + x1 + ' ' + y1 + ' A ' + radius + ' ' + radius + ' 0 ' + largeArc + ' 1 ' + x2 + ' ' + y2 + ' Z';
        
        if (isDoughnut) {
            const x3 = centerX + innerRadius * Math.cos(endAngleRad);
            const y3 = centerY + innerRadius * Math.sin(endAngleRad);
            const x4 = centerX + innerRadius * Math.cos(startAngleRad);
            const y4 = centerY + innerRadius * Math.sin(startAngleRad);
            
            path = 'M ' + x1 + ' ' + y1 + ' A ' + radius + ' ' + radius + ' 0 ' + largeArc + ' 1 ' + x2 + ' ' + y2 + ' L ' + x3 + ' ' + y3 + ' A ' + innerRadius + ' ' + innerRadius + ' 0 ' + largeArc + ' 0 ' + x4 + ' ' + y4 + ' Z';
        }
        
        paths += '<path d="' + path + '" fill="' + segment.color + '" opacity="' + segment.opacity + '"/>';
    });
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            paths +
        '</svg>';
}

// 创建散点图预览
function createScatterChartPreview(width, height, color) {
    const pointCount = Math.min(15, Math.floor(width * height / 200));
    const padding = width * 0.1;
    
    let points = '';
    for (let i = 0; i < pointCount; i++) {
        const x = padding + Math.random() * (width - 2 * padding);
        const y = padding + Math.random() * (height - 2 * padding);
        const size = 1 + Math.random() * 2;
        
        points += '<circle cx="' + x + '" cy="' + y + '" r="' + size + '" fill="' + color + '" opacity="' + (0.6 + Math.random() * 0.4) + '"/>';
    }
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            points +
        '</svg>';
}

// 创建条形图预览（水平柱状图）
function createHorizontalBarChartPreview(width, height, color) {
    const barCount = Math.min(4, Math.floor(height / 15));
    const maxBarWidth = width * 0.6;
    
    let bars = '';
    for (let i = 0; i < barCount; i++) {
        const barWidth = maxBarWidth * (0.3 + Math.random() * 0.7);
        const barHeight = Math.max(3, height / barCount * 0.6);
        const x = width * 0.1;
        const y = (height / barCount) * i + (height / barCount - barHeight) / 2;
        
        bars += 
            '<rect x="' + x + '" y="' + y + '" ' +
                  'width="' + barWidth + '" height="' + barHeight + '" ' +
                  'fill="' + color + '" opacity="' + (0.7 + i * 0.1) + '" ' +
                  'rx="1"/>';
    }
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            bars +
        '</svg>';
}

// 创建面积图预览
function createAreaChartPreview(width, height, color) {
    const points = [];
    const pointCount = 6;
    const padding = width * 0.1;
    
    for (let i = 0; i < pointCount; i++) {
        const x = padding + (width - 2 * padding) * (i / (pointCount - 1));
        const y = height * 0.2 + Math.random() * height * 0.5;
        points.push(x + ',' + y);
    }
    
    // 创建面积路径，添加底部边界
    const firstPoint = points[0].split(',');
    const lastPoint = points[points.length - 1].split(',');
    const areaPoints = points.slice();
    areaPoints.push(lastPoint[0] + ',' + (height * 0.9)); // 右下角
    areaPoints.push(firstPoint[0] + ',' + (height * 0.9)); // 左下角
    
    let circles = '';
    points.forEach(function(point) {
        const coords = point.split(',');
        const x = coords[0];
        const y = coords[1];
        circles += '<circle cx="' + x + '" cy="' + y + '" r="1.5" fill="' + color + '"/>';
    });
    
    return 
        '<svg width="100%" height="100%" viewBox="0 0 ' + width + ' ' + height + '">' +
            '<polygon points="' + areaPoints.join(' ') + '" ' +
                     'fill="' + color + '" opacity="0.3"/>' +
            '<polyline points="' + points.join(' ') + '" ' +
                      'fill="none" stroke="' + color + '" ' +
                      'stroke-width="2" opacity="0.8"/>' +
            circles +
        '</svg>';
}

// 创建默认图表预览
function createDefaultChartPreview(width, height, color, type) {
    const icon = getChartTypeIcon(type);
    const iconSize = Math.min(width, height) * 0.4;
    
    return 
        '<div style="' +
            'display: flex;' +
            'align-items: center;' +
            'justify-content: center;' +
            'width: 100%;' +
            'height: 100%;' +
            'color: ' + color + ';' +
        '">' +
            '<i class="bi ' + icon + '" style="font-size: ' + iconSize + 'px; opacity: 0.7;"></i>' +
        '</div>';
}

// 生成ECharts选项用于预览
function generateEChartsOption(config, chartData) {
    if (!config || !chartData) {
        return {};
    }
    
    // 生成完整的颜色方案
    const dataLength = chartData.labels ? chartData.labels.length : (chartData.datasets && chartData.datasets[0] ? chartData.datasets[0].data.length : 5);
    const colors = generateColorsByScheme(config.colorScheme || 'default', config.primaryColor || '#0d6efd', dataLength);
    
    const option = {
        title: {
            text: config.title || '',
            left: 'center',
            top: '5%',
            textStyle: {
                fontSize: 14,
                color: config.primaryColor || '#333'
            }
        },
        tooltip: {
            trigger: 'axis',
            axisPointer: {
                type: 'shadow'
            }
        },
        color: colors,
        animation: false // 禁用动画以提高预览性能
    };
    
    switch (config.type) {
        case 'bar':
            option.xAxis = {
                type: 'category',
                data: chartData.labels,
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'bar',
                data: chartData.datasets[0].data
            }];
            break;
            
        case 'horizontalBar':
            option.xAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'category',
                data: chartData.labels,
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'bar',
                data: chartData.datasets[0].data
            }];
            break;
            
        case 'line':
            option.xAxis = {
                type: 'category',
                data: chartData.labels,
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'line',
                data: chartData.datasets[0].data
            }];
            break;
            
        case 'area':
            option.xAxis = {
                type: 'category',
                data: chartData.labels,
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'line',
                data: chartData.datasets[0].data,
                areaStyle: {}
            }];
            break;
            
        case 'pie':
        case 'doughnut':
            const pieData = chartData.labels.map(function(label, index) {
                return {
                    name: label,
                    value: chartData.datasets[0].data[index],
                    itemStyle: {
                        color: colors[index % colors.length]
                    }
                };
            });
            
            option.series = [{
                type: 'pie',
                radius: config.type === 'doughnut' ? ['40%', '70%'] : '70%',
                data: pieData,
                label: {
                    fontSize: 8,
                    show: true
                },
                labelLine: {
                    show: false
                }
            }];
            option.tooltip.trigger = 'item';
            break;
            
        case 'scatter':
            const scatterData = chartData.labels.map(function(label, index) {
                return [index, chartData.datasets[0].data[index]];
            });
            
            option.xAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'scatter',
                data: scatterData
            }];
            break;
            
        default:
            // 默认为柱状图
            option.xAxis = {
                type: 'category',
                data: chartData.labels || ['数据1', '数据2', '数据3'],
                axisLabel: { fontSize: 10 }
            };
            option.yAxis = {
                type: 'value',
                axisLabel: { fontSize: 10 }
            };
            option.series = [{
                type: 'bar',
                data: chartData.datasets[0]?.data || [10, 20, 30]
            }];
    }
    
    return option;
}

// 导入布局模板
function importLayoutTemplate() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.style.display = 'none';
    
    input.addEventListener('change', function(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!file.name.endsWith('.json')) {
            showErrorMessage('请选择JSON格式的模板文件');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                // 验证模板数据结构
                if (!data.templates || !Array.isArray(data.templates) || data.templates.length === 0) {
                    throw new Error('模板文件格式无效或不包含模板数据');
                }
                
                // 选择要导入的模板
                showTemplateSelectionModal(data.templates);
                
            } catch (error) {
                console.error('导入模板错误:', error);
                showErrorMessage('导入模板失败: ' + error.message);
            }
        };
        
        reader.onerror = function() {
            showErrorMessage('读取文件失败');
        };
        
        reader.readAsText(file);
    });
    
    document.body.appendChild(input);
    input.click();
    document.body.removeChild(input);
}

// 显示模板选择模态框
function showTemplateSelectionModal(templates) {
    const modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.innerHTML = `
        <div class="modal-dialog modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">
                        <i class="bi bi-upload"></i>
                        选择要导入的模板
                    </h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                </div>
                <div class="modal-body">
                    <div class="template-selection-list">
                        ${templates.map((template, index) => `
                            <div class="template-item" data-template-index="${index}">
                                <div class="d-flex justify-content-between align-items-start">
                                    <div>
                                        <h6 class="mb-1">${template.name}</h6>
                                        <p class="text-muted small mb-1">${template.description || '无描述'}</p>
                                        <div class="template-info">
                                            <span class="badge bg-secondary">${getChartTypeName(template.config?.type || 'bar')}</span>
                                            ${template.layout ? `<span class="badge bg-info">${template.layout.width}×${template.layout.height}</span>` : ''}
                                            ${template.metadata ? `<span class="badge bg-primary">${template.metadata.chartCount}图表</span>` : ''}
                                        </div>
                                    </div>
                                    <button class="btn btn-outline-primary btn-sm" onclick="applyImportedTemplate(${index})">
                                        <i class="bi bi-download"></i>
                                        导入此模板
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">取消</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    const bsModal = new bootstrap.Modal(modal);
    
    // 存储模板数据供后续使用
    window.importedTemplates = templates;
    
    bsModal.show();
    
    // 模态框关闭后移除元素
    modal.addEventListener('hidden.bs.modal', function() {
        document.body.removeChild(modal);
        delete window.importedTemplates;
    });
}

// 应用导入的模板
function applyImportedTemplate(index) {
    if (!window.importedTemplates || !window.importedTemplates[index]) {
        showErrorMessage('模板数据不存在');
        return;
    }
    
    const template = window.importedTemplates[index];
    
    try {
        // 导入布局信息
        if (template.layout) {
            appState.layoutConfig.width = template.layout.width || 1200;
            appState.layoutConfig.height = template.layout.height || 800;
            
            // 更新UI输入框
            document.getElementById('canvasWidth').value = appState.layoutConfig.width;
            document.getElementById('canvasHeight').value = appState.layoutConfig.height;
        }
        
        // 导入图表信息
        if (template.charts && template.charts.length > 0) {
            appState.layoutConfig.charts = template.charts.map(chart => ({
                ...chart,
                configured: false // 重置配置状态，需要重新配置
            }));
            appState.layoutConfig.chartCount = template.charts.length;
            
            // 更新图表数量输入框
            document.getElementById('chartCount').value = appState.layoutConfig.chartCount;
        } else if (template.config) {
            // 兼容旧版本单图表模板
            appState.layoutConfig.charts = [{
                id: 1,
                x: 50,
                y: 50,
                width: appState.layoutConfig.width - 100,
                height: appState.layoutConfig.height - 100,
                title: template.config.title || '图表 1',
                configured: false
            }];
            appState.layoutConfig.chartCount = 1;
        }
        
        // 更新布局设计器
        updateLayoutDesigner();
        updateChartCountBadge();
        
        // 关闭模态框
        const modal = document.querySelector('.modal.show');
        if (modal) {
            bootstrap.Modal.getInstance(modal).hide();
        }
        
        showSuccessMessage(`成功导入模板 "${template.name}"，包含 ${appState.layoutConfig.chartCount} 个图表`);
        
    } catch (error) {
        console.error('应用模板错误:', error);
        showErrorMessage('应用模板失败: ' + error.message);
    }
}

// 布局设计相关的全局函数
window.initializeLayoutDesign = initializeLayoutDesign;
window.applyLayoutTemplate = applyLayoutTemplate;
window.updateLayoutDesigner = updateLayoutDesigner;
window.resetLayout = resetLayout;
window.confirmLayout = confirmLayout;

// 多图表管理功能
function openMultiChartManager() {
    const modal = new bootstrap.Modal(document.getElementById('multiChartModal'));
    initializeMultiChartCanvas();
    modal.show();
}

function initializeMultiChartCanvas() {
    const canvas = document.getElementById('multiChartCanvas');
    const width = parseInt(document.getElementById('layoutWidth').value) || 600;
    const height = parseInt(document.getElementById('layoutHeight').value) || 400;
    const gridEnabled = document.getElementById('enableGrid').checked;
    
    canvas.innerHTML = `
        <div class="canvas-container" style="width: 400px; height: 300px; border: 2px solid #dee2e6; border-radius: 8px; position: relative; background: ${gridEnabled ? 'repeating-linear-gradient(0deg, transparent, transparent 9px, #f8f9fa 9px, #f8f9fa 10px), repeating-linear-gradient(90deg, transparent, transparent 9px, #f8f9fa 9px, #f8f9fa 10px)' : '#fff'}; overflow: hidden;">
            <div class="chart-item" style="position: absolute; top: 20px; left: 20px; width: 180px; height: 120px; border: 2px dashed #0d6efd; border-radius: 4px; background: rgba(13, 110, 253, 0.1); display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: move;" draggable="true" data-chart-id="1">
                <i class="bi bi-graph-up" style="color: #0d6efd; font-size: 20px;"></i>
                <small style="color: #0d6efd; margin-top: 4px;">当前图表</small>
                <div class="chart-controls" style="position: absolute; top: -8px; right: -8px;">
                    <button class="btn btn-danger btn-sm rounded-circle" style="width: 20px; height: 20px; padding: 0; font-size: 10px;" onclick="removeChart(1)">×</button>
                </div>
            </div>
        </div>
        <div class="canvas-info mt-2 text-center">
            <small class="text-muted">拖拽图表调整位置，点击图表类型添加新图表</small>
        </div>
    `;
    
    // 初始化拖拽功能
    initializeDragAndDrop();
    
    // 初始化图表类型点击事件
    document.querySelectorAll('.chart-type-item').forEach(item => {
        item.addEventListener('click', function() {
            const type = this.dataset.type;
            addNewChart(type);
        });
    });
}

function initializeDragAndDrop() {
    const canvas = document.querySelector('.canvas-container');
    let draggedElement = null;
    let offset = { x: 0, y: 0 };
    
    canvas.addEventListener('dragstart', function(e) {
        if (e.target.classList.contains('chart-item')) {
            draggedElement = e.target;
            const rect = e.target.getBoundingClientRect();
            const canvasRect = canvas.getBoundingClientRect();
            offset.x = e.clientX - rect.left;
            offset.y = e.clientY - rect.top;
        }
    });
    
    canvas.addEventListener('dragover', function(e) {
        e.preventDefault();
    });
    
    canvas.addEventListener('drop', function(e) {
        e.preventDefault();
        if (draggedElement) {
            const canvasRect = canvas.getBoundingClientRect();
            const x = e.clientX - canvasRect.left - offset.x;
            const y = e.clientY - canvasRect.top - offset.y;
            
            // 限制在画布范围内
            const maxX = canvas.offsetWidth - draggedElement.offsetWidth;
            const maxY = canvas.offsetHeight - draggedElement.offsetHeight;
            
            draggedElement.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
            draggedElement.style.top = Math.max(0, Math.min(y, maxY)) + 'px';
            
            draggedElement = null;
        }
    });
}

function addNewChart(type) {
    const canvas = document.querySelector('.canvas-container');
    const chartCount = canvas.querySelectorAll('.chart-item').length;
    const newId = chartCount + 1;
    
    const chartIcons = {
        'bar': 'bi-bar-chart',
        'line': 'bi-graph-up',
        'pie': 'bi-pie-chart'
    };
    
    const newChart = document.createElement('div');
    newChart.className = 'chart-item';
    newChart.draggable = true;
    newChart.dataset.chartId = newId;
    newChart.style.cssText = `position: absolute; top: ${20 + (chartCount * 30)}px; left: ${20 + (chartCount * 30)}px; width: 180px; height: 120px; border: 2px dashed #28a745; border-radius: 4px; background: rgba(40, 167, 69, 0.1); display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: move;`;
    
    newChart.innerHTML = `
        <i class="bi ${chartIcons[type] || 'bi-graph-up'}" style="color: #28a745; font-size: 20px;"></i>
        <small style="color: #28a745; margin-top: 4px;">${getChartTypeName(type)}</small>
        <div class="chart-controls" style="position: absolute; top: -8px; right: -8px;">
            <button class="btn btn-danger btn-sm rounded-circle" style="width: 20px; height: 20px; padding: 0; font-size: 10px;" onclick="removeChart(${newId})">×</button>
        </div>
    `;
    
    canvas.appendChild(newChart);
    
    // 重新初始化拖拽（新元素需要绑定事件）
    initializeDragAndDrop();
}

function removeChart(chartId) {
    const chart = document.querySelector(`[data-chart-id="${chartId}"]`);
    if (chart) {
        chart.remove();
    }
}

function saveMultiChartLayout() {
    const canvas = document.querySelector('.canvas-container');
    const charts = canvas.querySelectorAll('.chart-item');
    const chartData = [];
    
    charts.forEach((chart, index) => {
        const rect = chart.getBoundingClientRect();
        const canvasRect = canvas.getBoundingClientRect();
        
        chartData.push({
            id: index + 1,
            type: 'bar', // 这里需要根据实际图表类型设置
            position: {
                x: chart.offsetLeft,
                y: chart.offsetTop
            },
            size: {
                width: chart.offsetWidth,
                height: chart.offsetHeight
            },
            title: `图表 ${index + 1}`
        });
    });
    
    // 更新应用状态
    appState.currentCharts = chartData;
    appState.multiChartMode = true;
    
    // 关闭模态框
    const modal = bootstrap.Modal.getInstance(document.getElementById('multiChartModal'));
    modal.hide();
    
    // 更新布局预览
    updateLayoutPreview();
    
    showSuccessMessage(`多图表布局已保存，包含 ${chartData.length} 个图表`);
}

// 绑定保存多图表布局按钮
document.addEventListener('DOMContentLoaded', function() {
    const saveMultiBtn = document.getElementById('saveMultiChartLayout');
    if (saveMultiBtn) {
        saveMultiBtn.addEventListener('click', saveMultiChartLayout);
    }
});

// 获取图表类型名称
// 显示成功消息
function showSuccessMessage(message) {
    const alert = document.createElement('div');
    alert.className = 'alert alert-success alert-dismissible fade show position-fixed';
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
        <i class="bi bi-check-circle-fill"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(alert);
    
    // 自动移除
    setTimeout(() => {
        if (alert.parentNode) {
            alert.parentNode.removeChild(alert);
        }
    }, 3000);
}

// 显示错误消息
function showErrorMessage(message) {
    const alert = document.createElement('div');
    alert.className = 'alert alert-danger alert-dismissible fade show position-fixed';
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
        <i class="bi bi-exclamation-triangle-fill"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(alert);
    
    // 自动移除
    setTimeout(() => {
        if (alert.parentNode) {
            alert.parentNode.removeChild(alert);
        }
    }, 5000);
}

// 显示信息消息
function showInfoMessage(message) {
    const alert = document.createElement('div');
    alert.className = 'alert alert-info alert-dismissible fade show position-fixed';
    alert.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alert.innerHTML = `
        <i class="bi bi-info-circle-fill"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(alert);
    
    // 自动移除
    setTimeout(() => {
        if (alert.parentNode) {
            alert.parentNode.removeChild(alert);
        }
    }, 5000);
}

// =============================================
// 第四步：输出确认功能
// =============================================

// 初始化第四步功能
function initializeStep4() {
    const finalPreviewContainer = document.getElementById('finalPreview');
    const downloadOutputBtn = document.getElementById('downloadOutput');
    const saveTemplateBtn = document.querySelector('#step4 #saveTemplate');
    const exportTemplatesBtn = document.querySelector('#step4 #exportTemplates');
    const clearTemplatesBtn = document.querySelector('#step4 #clearTemplates');
    
    console.log('正在初始化第四步...');
    console.log('找到的元素:', {
        finalPreview: !!finalPreviewContainer,
        downloadOutput: !!downloadOutputBtn,
        saveTemplate: !!saveTemplateBtn,
        exportTemplates: !!exportTemplatesBtn,
        clearTemplates: !!clearTemplatesBtn
    });
    
    // 绑定事件监听器
    if (downloadOutputBtn) {
        downloadOutputBtn.addEventListener('click', downloadOutput);
        console.log('下载输出按钮事件已绑定');
    }
    
    if (saveTemplateBtn) {
        saveTemplateBtn.addEventListener('click', saveTemplateFromStep4);
        console.log('保存模板按钮事件已绑定');
    }
    
    if (exportTemplatesBtn) {
        exportTemplatesBtn.addEventListener('click', exportTemplates);
        console.log('导出模板按钮事件已绑定');
    }
    
    if (clearTemplatesBtn) {
        clearTemplatesBtn.addEventListener('click', clearAllTemplates);
        console.log('清除模板按钮事件已绑定');
    }
    
    // 更新最终预览
    updateFinalPreview();
    
    console.log('第四步初始化完成');
}

// 更新最终预览
function updateFinalPreview() {
    const container = document.getElementById('finalPreview');
    if (!container) {
        console.warn('未找到最终预览容器');
        return;
    }
    
    if (!appState.layoutConfig || !appState.layoutConfig.charts || appState.layoutConfig.charts.length === 0) {
        container.innerHTML = 
            '<div class="text-center text-muted p-4">' +
                '<i class="bi bi-exclamation-triangle display-4"></i>' +
                '<p class="mt-2">请先完成前面的步骤</p>' +
                '<small>需要先设计布局并配置图表</small>' +
            '</div>';
        return;
    }
    
    const width = appState.layoutConfig.width;
    const height = appState.layoutConfig.height;
    const charts = appState.layoutConfig.charts;
    
    // 计算预览比例，确保适合容器
    const containerWidth = container.offsetWidth || 600;
    const containerHeight = 400;
    const scaleX = containerWidth / width;
    const scaleY = containerHeight / height;
    const scale = Math.min(scaleX, scaleY, 0.8);
    
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    
    // 统计信息
    const configuredCount = charts.filter(function(c) { return c.configured; }).length;
    const totalCount = charts.length;
    
    // 生成图表HTML
    let chartsHtml = '';
    charts.forEach(function(chart, index) {
        const hasConfig = chart.configured && chart.config;
        const scaledX = chart.x * scale;
        const scaledY = chart.y * scale;
        const scaledChartWidth = chart.width * scale;
        const scaledChartHeight = chart.height * scale;
        
        let chartContent = '';
        const borderColor = hasConfig ? '#28a745' : '#dc3545';
        const backgroundColor = hasConfig ? 'rgba(40, 167, 69, 0.05)' : 'rgba(220, 53, 69, 0.05)';
        
        if (hasConfig && typeof createChartPreview === 'function') {
            chartContent = createChartPreview(chart.config, scaledChartWidth - 8, scaledChartHeight - 8);
        }
        
        if (!chartContent) {
            const iconType = hasConfig ? getChartTypeIcon(chart.config ? chart.config.type : 'bar') : 'bi-exclamation-triangle';
            const statusText = hasConfig ? getChartTypeName(chart.config ? chart.config.type : 'bar') : '未配置';
            
            chartContent = 
                '<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: ' + borderColor + '; padding: 8px;">' +
                    '<i class="bi ' + iconType + '" style="font-size: ' + Math.min(scaledChartWidth / 6, 32) + 'px; margin-bottom: 8px;"></i>' +
                    '<div style="font-size: ' + Math.min(scaledChartWidth / 10, 14) + 'px; font-weight: 600; text-align: center; line-height: 1.2;">' + chart.title + '</div>' +
                    '<div style="font-size: ' + Math.min(scaledChartWidth / 12, 12) + 'px; color: #6c757d; margin-top: 4px;">' + statusText + '</div>' +
                '</div>';
        }
        
        chartsHtml += 
            '<div class="final-chart ' + (hasConfig ? 'configured' : 'unconfigured') + '" data-chart-index="' + index + '" style="' +
                'position: absolute; left: ' + scaledX + 'px; top: ' + scaledY + 'px; ' +
                'width: ' + scaledChartWidth + 'px; height: ' + scaledChartHeight + 'px; ' +
                'border: 2px solid ' + borderColor + '; border-radius: 8px; background: ' + backgroundColor + '; ' +
                'box-shadow: 0 2px 8px rgba(0,0,0,0.1); transition: all 0.3s ease; overflow: hidden; cursor: pointer;">' +
                chartContent +
                '<div class="chart-overlay" style="position: absolute; top: 4px; right: 4px; display: flex; gap: 4px;">' +
                    (hasConfig ? '<span class="status-icon success">✓</span>' : '<span class="status-icon error">!</span>') +
                '</div>' +
            '</div>';
    });
    
    container.innerHTML = 
        '<div class="final-preview-container" style="display: flex; flex-direction: column; align-items: center; gap: 20px;">' +
            '<div class="preview-stats" style="display: flex; gap: 20px; padding: 12px 20px; background: linear-gradient(135deg, #f8f9fa, #e9ecef); border-radius: 8px; border: 1px solid #dee2e6;">' +
                '<div class="stat-item"><i class="bi bi-aspect-ratio text-primary"></i><span>尺寸: ' + width + '×' + height + 'px</span></div>' +
                '<div class="stat-item"><i class="bi bi-grid-3x3 text-info"></i><span>图表: ' + totalCount + '个</span></div>' +
                '<div class="stat-item"><i class="bi bi-check-circle ' + (configuredCount === totalCount ? 'text-success' : 'text-warning') + '"></i><span>已配置: ' + configuredCount + '/' + totalCount + '</span></div>' +
            '</div>' +
            '<div class="final-layout-preview" style="width: ' + scaledWidth + 'px; height: ' + scaledHeight + 'px; border: 3px solid #dee2e6; border-radius: 12px; position: relative; ' +
                'background: linear-gradient(45deg, #ffffff 25%, transparent 25%), linear-gradient(-45deg, #ffffff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ffffff 75%), linear-gradient(-45deg, transparent 75%, #ffffff 75%); ' +
                'background-size: 20px 20px; background-position: 0 0, 0 10px, 10px -10px, -10px 0px; background-color: #f8f9fa; box-shadow: 0 8px 32px rgba(0,0,0,0.1);">' +
                chartsHtml +
            '</div>' +
            '<div class="preview-actions" style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">' +
                '<button class="btn btn-outline-primary btn-sm" onclick="zoomPreview()"><i class="bi bi-zoom-in"></i> 放大预览</button>' +
                '<button class="btn btn-outline-secondary btn-sm" onclick="goToStep(3)"><i class="bi bi-arrow-left"></i> 返回配置</button>' +
            '</div>' +
        '</div>';
    
    // 为图表添加悬停效果
    container.querySelectorAll('.final-chart').forEach(function(chart) {
        chart.addEventListener('mouseenter', function() {
            this.style.transform = 'scale(1.02)';
            this.style.zIndex = '10';
        });
        
        chart.addEventListener('mouseleave', function() {
            this.style.transform = 'scale(1)';
            this.style.zIndex = '1';
        });
        
        chart.addEventListener('click', function() {
            const index = parseInt(this.dataset.chartIndex);
            goToStep(3);
            setTimeout(function() {
                const selector = document.getElementById('currentChartSelector');
                if (selector) {
                    selector.value = index;
                    onChartSelectorChange();
                }
            }, 100);
        });
    });
    
    console.log('最终预览已更新');
}

// 放大预览功能
function zoomPreview() {
    if (!appState.layoutConfig || !appState.layoutConfig.charts) {
        showErrorMessage('没有可预览的内容');
        return;
    }
    
    const width = appState.layoutConfig.width;
    const height = appState.layoutConfig.height;
    const charts = appState.layoutConfig.charts;
    
    // 生成放大版本的图表HTML
    let chartsHtml = '';
    charts.forEach(function(chart, index) {
        const hasConfig = chart.configured && chart.config;
        const borderColor = hasConfig ? '#28a745' : '#dc3545';
        const backgroundColor = hasConfig ? 'rgba(40, 167, 69, 0.05)' : 'rgba(220, 53, 69, 0.05)';
        
        let chartContent = '';
        if (hasConfig && typeof createChartPreview === 'function') {
            chartContent = createChartPreview(chart.config, chart.width - 16, chart.height - 16);
        }
        
        if (!chartContent) {
            const iconType = hasConfig ? getChartTypeIcon(chart.config ? chart.config.type : 'bar') : 'bi-exclamation-triangle';
            const statusText = hasConfig ? getChartTypeName(chart.config ? chart.config.type : 'bar') : '未配置';
            
            chartContent = 
                '<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: ' + borderColor + '; padding: 16px;">' +
                    '<i class="bi ' + iconType + '" style="font-size: 48px; margin-bottom: 16px;"></i>' +
                    '<div style="font-size: 18px; font-weight: 600; text-align: center; line-height: 1.2; margin-bottom: 8px;">' + chart.title + '</div>' +
                    '<div style="font-size: 14px; color: #6c757d;">' + statusText + '</div>' +
                '</div>';
        }
        
        chartsHtml += 
            '<div class="zoom-chart" style="' +
                'position: absolute; left: ' + chart.x + 'px; top: ' + chart.y + 'px; ' +
                'width: ' + chart.width + 'px; height: ' + chart.height + 'px; ' +
                'border: 3px solid ' + borderColor + '; border-radius: 12px; background: ' + backgroundColor + '; ' +
                'box-shadow: 0 4px 20px rgba(0,0,0,0.15); overflow: hidden;">' +
                chartContent +
                '<div style="position: absolute; top: 8px; right: 8px;">' +
                    (hasConfig ? '<span class="status-icon success" style="width: 24px; height: 24px; font-size: 14px;">✓</span>' : '<span class="status-icon error" style="width: 24px; height: 24px; font-size: 14px;">!</span>') +
                '</div>' +
            '</div>';
    });
    
    // 创建模态框内容
    const modalContent = 
        '<div class="zoom-preview-content" style="' +
            'width: ' + width + 'px; height: ' + height + 'px; margin: 20px auto; ' +
            'border: 4px solid #dee2e6; border-radius: 16px; position: relative; ' +
            'background: linear-gradient(45deg, #ffffff 25%, transparent 25%), linear-gradient(-45deg, #ffffff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ffffff 75%), linear-gradient(-45deg, transparent 75%, #ffffff 75%); ' +
            'background-size: 30px 30px; background-position: 0 0, 0 15px, 15px -15px, -15px 0px; background-color: #f8f9fa; ' +
            'box-shadow: 0 12px 48px rgba(0,0,0,0.2); max-width: 90vw; max-height: 80vh; overflow: auto;">' +
            chartsHtml +
        '</div>';
    
    // 显示模态框
    showModal('放大预览', modalContent, 'zoom-preview-modal');
}

// 显示模态框的辅助函数
function showModal(title, content, modalClass) {
    // 移除现有模态框
    const existingModal = document.querySelector('.modal.show');
    if (existingModal) {
        existingModal.remove();
    }
    
    const modalId = 'modal_' + Date.now();
    const modalHtml = 
        '<div class="modal fade ' + (modalClass || '') + '" id="' + modalId + '" tabindex="-1">' +
            '<div class="modal-dialog modal-xl">' +
                '<div class="modal-content">' +
                    '<div class="modal-header">' +
                        '<h5 class="modal-title">' + title + '</h5>' +
                        '<button type="button" class="btn-close" data-bs-dismiss="modal"></button>' +
                    '</div>' +
                    '<div class="modal-body">' +
                        content +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    const modal = new bootstrap.Modal(document.getElementById(modalId), {
        backdrop: true,
        keyboard: true
    });
    
    modal.show();
    
    // 清理：模态框关闭后删除元素
    document.getElementById(modalId).addEventListener('hidden.bs.modal', function() {
        this.remove();
    });
}
// 下载输出
function downloadOutput() {
    console.log('开始下载输出...');
    
    const formatRadio = document.querySelector('input[name="outputFormat"]:checked');
    const qualityInput = document.getElementById('imageQuality');
    const fontSizeInput = document.getElementById('fontSizeScale');
    
    if (!formatRadio) {
        showErrorMessage('请选择输出格式');
        return;
    }
    
    const format = formatRadio.value;
    const quality = qualityInput ? parseInt(qualityInput.value) : 2;
    const fontSizeScale = fontSizeInput ? parseFloat(fontSizeInput.value) : 1.5;
    
    if (!appState.layoutConfig || !appState.layoutConfig.charts || appState.layoutConfig.charts.length === 0) {
        showErrorMessage('请先完成图表配置');
        return;
    }
    
    // 检查是否所有图表都已配置
    const unconfiguredCharts = appState.layoutConfig.charts.filter(function(chart) { return !chart.configured; });
    if (unconfiguredCharts.length > 0) {
        const confirmResult = window.confirm('还有 ' + unconfiguredCharts.length + ' 个图表未配置，是否继续下载？');
        if (!confirmResult) return;
    }
    
    try {
        switch (format) {
            case 'png':
                downloadAsRealChartPNG(quality, fontSizeScale);
                break;
            case 'svg':
                downloadAsRealChartSVG();
                break;
            case 'pdf':
                downloadAsRealChartPDF();
                break;
            case 'html':
                downloadAsInteractiveHTML();
                break;
            default:
                showErrorMessage('不支持的输出格式');
        }
    } catch (error) {
        console.error('下载失败:', error);
        showErrorMessage('下载失败: ' + error.message);
    }
}

// 下载真实的ECharts图表为PNG
function downloadAsRealChartPNG(quality, fontSizeScale) {
    if (quality === undefined) quality = 2;
    if (fontSizeScale === undefined) fontSizeScale = 1.5;
    
    const layoutConfig = appState.layoutConfig;
    if (!layoutConfig || !layoutConfig.charts || layoutConfig.charts.length === 0) {
        showErrorMessage('没有可下载的图表');
        return;
    }
    
    // 根据图表数量调整质量因子，避免字体过小
    const chartCount = layoutConfig.charts.filter(function(chart) { return chart.configured && chart.config; }).length;
    const adjustedQuality = chartCount >= 2 ? Math.max(1, quality * 0.7) : quality; // 多图表时降低质量因子
    
    // 创建一个全尺寸的隐藏容器来渲染完整的仪表板
    const dashboardContainer = document.createElement('div');
    dashboardContainer.style.cssText = 
        'position: absolute; top: -9999px; left: -9999px; visibility: hidden; ' +
        'width: ' + (layoutConfig.width * adjustedQuality) + 'px; ' +
        'height: ' + (layoutConfig.height * adjustedQuality) + 'px; ' +
        'background: white; overflow: hidden;';
    document.body.appendChild(dashboardContainer);
    
    // 为每个配置的图表创建真实的ECharts实例
    const chartInstances = [];
    let completedCharts = 0;
    const configuredCharts = layoutConfig.charts.filter(function(chart) { return chart.configured && chart.config; });
    
    if (configuredCharts.length === 0) {
        showErrorMessage('没有配置完成的图表可以下载');
        document.body.removeChild(dashboardContainer);
        return;
    }
    
    configuredCharts.forEach(function(chart, index) {
        // 为每个图表创建容器
        const chartContainer = document.createElement('div');
        chartContainer.style.cssText = 
            'position: absolute; ' +
            'left: ' + (chart.x * adjustedQuality) + 'px; ' +
            'top: ' + (chart.y * adjustedQuality) + 'px; ' +
            'width: ' + (chart.width * adjustedQuality) + 'px; ' +
            'height: ' + (chart.height * adjustedQuality) + 'px; ' +
            'background: white; border: 1px solid #ddd;';
        
        dashboardContainer.appendChild(chartContainer);
        
        try {
            // 初始化ECharts实例
            const chartInstance = echarts.init(chartContainer);
            chartInstances.push(chartInstance);
            
            // 准备真实数据
            const originalData = appState.data;
            const chartData = prepareChartDataForDownload(chart.config);
            
            // 生成高质量的ECharts选项，使用调整后的质量因子和字体大小
            const option = generateEChartsOptionForDownload(chart.config, chartData, adjustedQuality, fontSizeScale);
            
            // 设置选项
            chartInstance.setOption(option);
            
            completedCharts++;
            
            // 当所有图表完成时，生成最终图片
            if (completedCharts === configuredCharts.length) {
                setTimeout(function() {
                    captureAndDownloadDashboard(dashboardContainer, chartInstances, 'png');
                }, 500); // 等待渲染完成
            }
            
        } catch (error) {
            console.error('图表渲染失败:', error);
            completedCharts++;
            
            if (completedCharts === configuredCharts.length) {
                setTimeout(function() {
                    captureAndDownloadDashboard(dashboardContainer, chartInstances, 'png');
                }, 500);
            }
        }
    });
}

// 准备用于下载的图表数据
function prepareChartDataForDownload(config) {
    if (!appState.data || appState.data.length === 0) {
        return generateSampleDataForPreview(config);
    }
    
    // 使用完整的真实数据
    const originalData = appState.data;
    const tempData = appState.data;
    
    appState.data = originalData;
    
    try {
        const result = prepareChartData(config);
        return result;
    } finally {
        appState.data = tempData;
    }
}

// 生成用于下载的高质量ECharts选项
function generateEChartsOptionForDownload(config, chartData, quality, fontSizeScale) {
    if (fontSizeScale === undefined) fontSizeScale = 1.5;
    
    const baseOption = generateEChartsOption(config, chartData);
    
    // 计算合理的字体缩放因子，结合用户设置和质量参数
    const fontScaleFactor = Math.min(quality, 2.5) * fontSizeScale; // 用户可调节 + 质量限制
    const minFontSize = Math.max(6, 8 * fontSizeScale); // 根据用户设置调整最小字体
    
    // 针对高质量输出调整选项
    if (baseOption.title && baseOption.title.textStyle) {
        const newFontSize = Math.max(minFontSize + 2, (baseOption.title.textStyle.fontSize || 14) * fontScaleFactor);
        baseOption.title.textStyle.fontSize = newFontSize;
    }
    
    if (baseOption.legend && baseOption.legend.textStyle) {
        const newFontSize = Math.max(minFontSize, (baseOption.legend.textStyle.fontSize || 12) * fontScaleFactor);
        baseOption.legend.textStyle.fontSize = newFontSize;
    }
    
    // 调整坐标轴字体
    if (baseOption.xAxis) {
        if (Array.isArray(baseOption.xAxis)) {
            baseOption.xAxis.forEach(function(axis) {
                if (axis.axisLabel) {
                    const newFontSize = Math.max(minFontSize, (axis.axisLabel.fontSize || 10) * fontScaleFactor);
                    axis.axisLabel.fontSize = newFontSize;
                }
            });
        } else {
            baseOption.xAxis.axisLabel = baseOption.xAxis.axisLabel || {};
            const newFontSize = Math.max(minFontSize, (baseOption.xAxis.axisLabel.fontSize || 10) * fontScaleFactor);
            baseOption.xAxis.axisLabel.fontSize = newFontSize;
        }
    }
    
    if (baseOption.yAxis) {
        if (Array.isArray(baseOption.yAxis)) {
            baseOption.yAxis.forEach(function(axis) {
                if (axis.axisLabel) {
                    const newFontSize = Math.max(minFontSize, (axis.axisLabel.fontSize || 10) * fontScaleFactor);
                    axis.axisLabel.fontSize = newFontSize;
                }
            });
        } else {
            baseOption.yAxis.axisLabel = baseOption.yAxis.axisLabel || {};
            const newFontSize = Math.max(minFontSize, (baseOption.yAxis.axisLabel.fontSize || 10) * fontScaleFactor);
            baseOption.yAxis.axisLabel.fontSize = newFontSize;
        }
    }
    
    // 调整系列标签
    if (baseOption.series && Array.isArray(baseOption.series)) {
        baseOption.series.forEach(function(series) {
            if (series.label && series.label.fontSize) {
                const newFontSize = Math.max(minFontSize - 1, series.label.fontSize * fontScaleFactor);
                series.label.fontSize = newFontSize;
            }
        });
    }
    
    // 确保动画关闭以提高导出质量
    baseOption.animation = false;
    
    return baseOption;
}

// 捕获并下载仪表板
function captureAndDownloadDashboard(container, chartInstances, format) {
    try {
        if (format === 'png') {
            // 确保容器是可见的用于捕获
            const originalStyle = {
                position: container.style.position,
                top: container.style.top,
                left: container.style.left,
                visibility: container.style.visibility
            };
            
            // 临时显示容器用于捕获
            container.style.position = 'fixed';
            container.style.top = '0px';
            container.style.left = '0px';
            container.style.visibility = 'visible';
            container.style.zIndex = '-9999'; // 确保不干扰用户界面
            
            // 等待一小段时间确保渲染完成
            setTimeout(function() {
                // 使用html2canvas库捕获整个容器
                if (typeof html2canvas !== 'undefined') {
                    html2canvas(container, {
                        backgroundColor: '#ffffff',
                        scale: 1,
                        useCORS: true,
                        allowTaint: true,
                        width: container.offsetWidth,
                        height: container.offsetHeight,
                        scrollX: 0,
                        scrollY: 0,
                        windowWidth: container.offsetWidth,
                        windowHeight: container.offsetHeight
                    }).then(function(canvas) {
                        // 恢复原始样式
                        container.style.position = originalStyle.position;
                        container.style.top = originalStyle.top;
                        container.style.left = originalStyle.left;
                        container.style.visibility = originalStyle.visibility;
                        
                        // 下载canvas
                        canvas.toBlob(function(blob) {
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'dashboard_charts_' + new Date().getTime() + '.png';
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            
                            showSuccessMessage('图表仪表板下载成功');
                            cleanupDownload(container, chartInstances);
                        }, 'image/png');
                    }).catch(function(error) {
                        console.error('html2canvas捕获失败，使用备用方法:', error);
                        // 恢复原始样式
                        container.style.position = originalStyle.position;
                        container.style.top = originalStyle.top;
                        container.style.left = originalStyle.left;
                        container.style.visibility = originalStyle.visibility;
                        
                        captureWithFallback(container, chartInstances);
                    });
                } else {
                    // 恢复原始样式
                    container.style.position = originalStyle.position;
                    container.style.top = originalStyle.top;
                    container.style.left = originalStyle.left;
                    container.style.visibility = originalStyle.visibility;
                    
                    // 备用方法：直接使用Canvas API
                    captureWithFallback(container, chartInstances);
                }
            }, 200);
        }
    } catch (error) {
        console.error('下载失败:', error);
        showErrorMessage('下载失败: ' + error.message);
        cleanupDownload(container, chartInstances);
    }
}

// 备用捕获方法
function captureWithFallback(container, chartInstances) {
    // 创建canvas，确保尺寸正确
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // 获取容器的实际尺寸
    const containerWidth = parseInt(container.style.width) || container.offsetWidth;
    const containerHeight = parseInt(container.style.height) || container.offsetHeight;
    
    canvas.width = containerWidth;
    canvas.height = containerHeight;
    
    // 设置白色背景
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 绘制每个图表的canvas
    let drawnCharts = 0;
    const totalCharts = chartInstances.length;
    
    if (totalCharts === 0) {
        showErrorMessage('没有图表可以下载');
        cleanupDownload(container, chartInstances);
        return;
    }
    
    chartInstances.forEach(function(chartInstance, index) {
        try {
            const chartCanvas = chartInstance.getDom().querySelector('canvas');
            if (chartCanvas) {
                const chartContainer = chartInstance.getDom();
                
                // 获取图表容器的位置和尺寸
                const leftPos = parseInt(chartContainer.style.left) || 0;
                const topPos = parseInt(chartContainer.style.top) || 0;
                const chartWidth = parseInt(chartContainer.style.width) || chartCanvas.width;
                const chartHeight = parseInt(chartContainer.style.height) || chartCanvas.height;
                
                // 确保绘制区域在画布范围内
                if (leftPos + chartWidth <= canvas.width && topPos + chartHeight <= canvas.height) {
                    // 绘制图表到主画布
                    ctx.drawImage(chartCanvas, 
                        leftPos, 
                        topPos,
                        chartWidth,
                        chartHeight
                    );
                    
                    console.log('图表绘制成功:', index, 'at', leftPos, topPos, chartWidth + 'x' + chartHeight);
                } else {
                    console.warn('图表位置超出画布范围:', index, leftPos, topPos, chartWidth, chartHeight, '画布:', canvas.width, canvas.height);
                }
            } else {
                console.warn('找不到图表canvas:', index);
            }
        } catch (error) {
            console.warn('绘制图表失败:', index, error);
        }
        
        drawnCharts++;
        if (drawnCharts === totalCharts) {
            // 所有图表处理完成，下载canvas
            canvas.toBlob(function(blob) {
                if (!blob) {
                    showErrorMessage('生成图像失败');
                    cleanupDownload(container, chartInstances);
                    return;
                }
                
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'dashboard_charts_' + new Date().getTime() + '.png';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                showSuccessMessage('图表仪表板下载成功');
                cleanupDownload(container, chartInstances);
            }, 'image/png', 1.0);
        }
    });
}

// 清理下载资源
function cleanupDownload(container, chartInstances) {
    // 销毁所有图表实例
    chartInstances.forEach(function(instance) {
        try {
            instance.dispose();
        } catch (error) {
            console.warn('销毁图表实例失败:', error);
        }
    });
    
    // 移除容器
    if (container && container.parentNode) {
        container.parentNode.removeChild(container);
    }
}
function downloadAsPNG(quality) {
    if (quality === undefined) quality = 2;
    
    const layoutConfig = appState.layoutConfig;
    if (!layoutConfig || !layoutConfig.charts || layoutConfig.charts.length === 0) {
        showErrorMessage('没有可下载的图表');
        return;
    }
    
    // 创建主画布
    const mainCanvas = document.createElement('canvas');
    const mainCtx = mainCanvas.getContext('2d');
    const width = layoutConfig.width;
    const height = layoutConfig.height;
    
    mainCanvas.width = width * quality;
    mainCanvas.height = height * quality;
    
    // 设置白色背景
    mainCtx.fillStyle = '#ffffff';
    mainCtx.fillRect(0, 0, mainCanvas.width, mainCanvas.height);
    
    // 计数器用于跟踪完成的图表
    let completedCharts = 0;
    const totalCharts = layoutConfig.charts.length;
    
    // 为每个图表创建ECharts实例并渲染
    layoutConfig.charts.forEach(function(chart, index) {
        if (chart.configured && chart.config) {
            // 创建临时容器
            const tempDiv = document.createElement('div');
            tempDiv.style.cssText = 'width: ' + (chart.width * quality) + 'px; height: ' + (chart.height * quality) + 'px; position: absolute; top: -9999px; visibility: hidden;';
            document.body.appendChild(tempDiv);
            
            try {
                // 初始化ECharts
                const chartInstance = echarts.init(tempDiv);
                
                // 准备数据和选项
                const chartData = prepareChartDataForPreview(chart.config);
                const option = generateEChartsOption(chart.config, chartData);
                
                // 调整选项适应高质量渲染
                option.animation = false;
                if (option.title && option.title.textStyle) {
                    option.title.textStyle.fontSize = option.title.textStyle.fontSize * quality;
                }
                
                // 设置选项
                chartInstance.setOption(option);
                
                // 等待渲染完成后获取图像
                setTimeout(function() {
                    try {
                        const chartCanvas = tempDiv.querySelector('canvas');
                        if (chartCanvas) {
                            // 绘制到主画布
                            mainCtx.drawImage(chartCanvas, 
                                chart.x * quality, 
                                chart.y * quality,
                                chart.width * quality,
                                chart.height * quality
                            );
                        } else {
                            // 如果没有canvas，绘制占位符
                            drawChartPlaceholder(mainCtx, chart, quality);
                        }
                    } catch (error) {
                        console.warn('图表渲染失败:', error);
                        drawChartPlaceholder(mainCtx, chart, quality);
                    }
                    
                    // 清理
                    chartInstance.dispose();
                    document.body.removeChild(tempDiv);
                    
                    completedCharts++;
                    
                    // 当所有图表完成时，下载图片
                    if (completedCharts === totalCharts) {
                        finalizePNGDownload(mainCanvas);
                    }
                }, 100);
                
            } catch (error) {
                console.warn('图表创建失败:', error);
                drawChartPlaceholder(mainCtx, chart, quality);
                document.body.removeChild(tempDiv);
                completedCharts++;
                
                if (completedCharts === totalCharts) {
                    finalizePNGDownload(mainCanvas);
                }
            }
        } else {
            // 未配置的图表，绘制占位符
            drawChartPlaceholder(mainCtx, chart, quality);
            completedCharts++;
            
            if (completedCharts === totalCharts) {
                finalizePNGDownload(mainCanvas);
            }
        }
    });
    
    // 如果没有图表，直接下载
    if (totalCharts === 0) {
        finalizePNGDownload(mainCanvas);
    }
}

// 绘制图表占位符
function drawChartPlaceholder(ctx, chart, quality) {
    const x = chart.x * quality;
    const y = chart.y * quality;
    const w = chart.width * quality;
    const h = chart.height * quality;
    
    // 绘制边框
    ctx.strokeStyle = chart.configured ? '#28a745' : '#6c757d';
    ctx.lineWidth = 2 * quality;
    ctx.strokeRect(x, y, w, h);
    
    // 填充背景
    ctx.fillStyle = chart.configured ? 'rgba(40, 167, 69, 0.1)' : 'rgba(108, 117, 125, 0.1)';
    ctx.fillRect(x, y, w, h);
    
    // 绘制文字
    ctx.fillStyle = chart.configured ? '#28a745' : '#6c757d';
    ctx.font = (16 * quality) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chart.title, x + w/2, y + h/2);
}

// 完成PNG下载
function finalizePNGDownload(canvas) {
    canvas.toBlob(function(blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'dashboard_' + new Date().getTime() + '.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showSuccessMessage('PNG文件下载成功');
    }, 'image/png');
}

// 下载为SVG
function downloadAsSVG() {
    const { width, height, charts } = appState.layoutConfig;
    
    let svgContent = '<?xml version="1.0" encoding="UTF-8"?>' +
'<svg width="' + width + '" height="' + height + '" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="100%" height="100%" fill="white"/>';
    
    charts.forEach(chart => {
        const color = chart.configured ? '#28a745' : '#6c757d';
        svgContent += 
    '<rect x="' + chart.x + '" y="' + chart.y + '" width="' + chart.width + '" height="' + chart.height + '" ' +
          'fill="' + (chart.configured ? 'rgba(40, 167, 69, 0.1)' : 'rgba(108, 117, 125, 0.1)') + '" ' +
          'stroke="' + color + '" stroke-width="2"/>' +
    '<text x="' + (chart.x + chart.width/2) + '" y="' + (chart.y + chart.height/2) + '" ' +
          'text-anchor="middle" font-family="Arial" font-size="16" fill="' + color + '">' +
        chart.title +
    '</text>';
    });
    
    svgContent += '</svg>';
    
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dashboard_' + new Date().getTime() + '.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showSuccessMessage('SVG文件下载成功');
}

// 下载为HTML
function downloadAsHTML() {
    const htmlContent = generateHTMLOutput();
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard_${new Date().getTime()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showSuccessMessage('HTML文件下载成功');
}

// 下载为PDF (简化版)
function downloadAsPDF() {
    showInfoMessage('PDF下载功能需要额外的库支持，当前版本暂不支持');
}

// 生成HTML输出
function generateHTMLOutput() {
    const { width, height, charts } = appState.layoutConfig;
    
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DataSuit Dashboard</title>
    <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
    <style>
        body { margin: 0; padding: 20px; font-family: Arial, sans-serif; background: #f5f5f5; }
        .dashboard { width: ${width}px; height: ${height}px; position: relative; margin: 0 auto; background: white; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        .chart { position: absolute; border: 1px solid #ddd; }
    </style>
</head>
<body>
    <div class="dashboard">
        ${charts.map(chart => `
            <div class="chart" id="chart_${chart.id}" style="left: ${chart.x}px; top: ${chart.y}px; width: ${chart.width}px; height: ${chart.height}px;"></div>
        `).join('')}
    </div>
    <script>
        // 这里可以添加ECharts图表初始化代码
        console.log('Dashboard generated by DataSuit');
    </script>
</body>
</html>`;
}

// 从第四步保存模板
function saveTemplateFromStep4() {
    console.log('开始从第四步保存模板...');
    
    const nameInput = document.querySelector('#step4 #templateName');
    const descInput = document.querySelector('#step4 #templateDescription');
    
    if (!nameInput) {
        showErrorMessage('未找到模板名称输入框');
        return;
    }
    
    const name = nameInput.value.trim();
    if (!name) {
        showErrorMessage('请输入模板名称');
        return;
    }
    
    if (!appState.layoutConfig || !appState.layoutConfig.charts || appState.layoutConfig.charts.length === 0) {
        showErrorMessage('没有可保存的布局');
        return;
    }
    
    const description = descInput ? descInput.value.trim() : '';
    
    try {
        const template = appState.saveTemplate(name, description, appState.layoutConfig);
        nameInput.value = '';
        if (descInput) descInput.value = '';
        updateTemplatesList();
        showSuccessMessage('模板保存成功！');
    } catch (error) {
        console.error('保存模板错误:', error);
        showErrorMessage('保存模板失败: ' + error.message);
    }
}

// 获取图表图标
function getChartIcon(type) {
    const icons = {
        'bar': 'bi-bar-chart',
        'line': 'bi-graph-up',
        'pie': 'bi-pie-chart',
        'scatter': 'bi-scatter',
        'area': 'bi-area-chart',
        'table': 'bi-table'
    };
    return icons[type] || 'bi-graph-up';
}

// 下载交互式HTML仪表板
function downloadAsInteractiveHTML() {
    const layoutConfig = appState.layoutConfig;
    if (!layoutConfig || !layoutConfig.charts || layoutConfig.charts.length === 0) {
        showErrorMessage('没有可下载的图表');
        return;
    }
    
    const configuredCharts = layoutConfig.charts.filter(function(chart) { return chart.configured && chart.config; });
    
    if (configuredCharts.length === 0) {
        showErrorMessage('没有配置完成的图表可以下载');
        return;
    }
    
    // 生成完整的HTML页面
    const htmlContent = generateHTMLDashboard(layoutConfig, configuredCharts);
    
    // 创建并下载HTML文件
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'interactive_dashboard_' + new Date().getTime() + '.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showSuccessMessage('交互式仪表板下载成功');
}

// 生成完整的HTML仪表板
function generateHTMLDashboard(layoutConfig, configuredCharts) {
    const htmlTemplate = '<!DOCTYPE html>' +
'<html lang="zh-CN">' +
'<head>' +
'    <meta charset="UTF-8">' +
'    <meta name="viewport" content="width=device-width, initial-scale=1.0">' +
'    <title>交互式数据仪表板</title>' +
'    <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>' +
'    <style>' +
'        body { margin: 0; padding: 0; font-family: Arial, sans-serif; background: #f5f5f5; }' +
'        .dashboard-container { position: relative; width: 100%; height: 100vh; background: white; overflow: auto; }' +
'        .chart-container { position: absolute; border: 1px solid #ddd; background: white; }' +
'        .chart-title { position: absolute; top: 5px; left: 10px; font-weight: bold; color: #333; z-index: 100; }' +
'    </style>' +
'</head>' +
'<body>' +
'    <div class="dashboard-container" id="dashboardContainer">' +
        generateChartContainersHTML(layoutConfig, configuredCharts) +
'    </div>' +
'    <script>' +
        generateChartScripts(configuredCharts) +
'    </script>' +
'</body>' +
'</html>';
    
    return htmlTemplate;
}

// 生成图表容器的HTML
function generateChartContainersHTML(layoutConfig, configuredCharts) {
    let html = '';
    
    configuredCharts.forEach(function(chart, index) {
        html += '<div class="chart-container" ' +
                'id="chart' + index + '" ' +
                'style="left: ' + chart.x + 'px; ' +
                       'top: ' + chart.y + 'px; ' +
                       'width: ' + chart.width + 'px; ' +
                       'height: ' + chart.height + 'px;">' +
                '</div>';
    });
    
    return html;
}

// 生成图表脚本
function generateChartScripts(configuredCharts) {
    let scripts = 'window.onload = function() {';
    
    configuredCharts.forEach(function(chart, index) {
        // 准备数据
        const chartData = prepareChartDataForExport(chart.config);
        const option = generateEChartsOption(chart.config, chartData);
        
        scripts += 'var chart' + index + ' = echarts.init(document.getElementById("chart' + index + '"));' +
                   'var option' + index + ' = ' + JSON.stringify(option) + ';' +
                   'chart' + index + '.setOption(option' + index + ');';
    });
    
    scripts += '};';
    
    return scripts;
}

// 为导出准备图表数据
function prepareChartDataForExport(config) {
    if (!appState.data || appState.data.length === 0) {
        return generateSampleDataForPreview(config);
    }
    
    return prepareChartData(config);
}

// SVG下载功能
function downloadAsRealChartSVG() {
    try {
        console.log('开始生成SVG输出...');
        
        if (!appState.layoutConfig || !appState.layoutConfig.charts || appState.layoutConfig.charts.length === 0) {
            showErrorMessage('没有可下载的图表');
            return;
        }
        
        const width = parseInt(document.getElementById('canvasWidth')?.value) || 1200;
        const height = parseInt(document.getElementById('canvasHeight')?.value) || 800;
        
        // 获取字体大小设置
        const fontSizeScale = parseFloat(document.getElementById('fontSizeScale')?.value) || 1.5;
        const baseFontSize = 12; // 基础字体大小
        const fontSize = Math.round(baseFontSize * fontSizeScale);
        const titleFontSize = Math.round(fontSize * 1.4);
        const axisFontSize = Math.round(fontSize * 0.8);
        
        // 创建SVG容器
        let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
        <style>
            .chart-title { font-family: Arial, sans-serif; font-size: ${titleFontSize}px; font-weight: bold; text-anchor: middle; }
            .chart-text { font-family: Arial, sans-serif; font-size: ${fontSize}px; }
            .chart-axis { font-family: Arial, sans-serif; font-size: ${axisFontSize}px; }
            .chart-axis-label { font-family: Arial, sans-serif; font-size: ${fontSize}px; font-weight: 500; }
        </style>
    </defs>
    <!-- 背景 -->
    <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="none"/>
`;
        
        // 为每个图表生成SVG内容
        for (let i = 0; i < appState.layoutConfig.charts.length; i++) {
            const chart = appState.layoutConfig.charts[i];
            const chartSVG = generateChartSVG(chart, i);
            svgContent += chartSVG;
        }
        
        svgContent += '</svg>';
        
        // 下载SVG文件
        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `数据可视化面板_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.svg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showSuccessMessage('SVG文件下载成功');
        
    } catch (error) {
        console.error('SVG下载失败:', error);
        showErrorMessage('SVG下载失败: ' + error.message);
    }
}

// 生成单个图表的SVG
function generateChartSVG(chart, index) {
    const config = chart.config;
    if (!config) {
        // 未配置的图表显示占位符
        return generatePlaceholderSVG(chart);
    }
    
    switch (config.type) {
        case 'bar':
            return generateBarChartSVG(chart, config);
        case 'horizontalBar':
            return generateHorizontalBarChartSVG(chart, config);
        case 'line':
            return generateLineChartSVG(chart, config);
        case 'area':
            return generateAreaChartSVG(chart, config);
        case 'pie':
            return generatePieChartSVG(chart, config);
        case 'doughnut':
            return generateDoughnutChartSVG(chart, config);
        case 'table':
            return generateTableSVG(chart, config);
        default:
            return generatePlaceholderSVG(chart);
    }
}

// 生成占位符SVG
function generatePlaceholderSVG(chart) {
    const { x, y, width, height, title } = chart;
    return `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#f8f9fa" stroke="#dee2e6" stroke-width="2" rx="8"/>
        <text x="${width/2}" y="${height/2 - 10}" class="chart-title" fill="#6c757d">${title}</text>
        <text x="${width/2}" y="${height/2 + 15}" class="chart-text" fill="#adb5bd" text-anchor="middle">未配置</text>
    </g>`;
}

// 生成柱状图SVG
function generateBarChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const chartArea = {
        x: 80,
        y: 50,
        width: width - 120,
        height: height - 120
    };
    
    const maxValue = Math.max(...data.datasets[0].data);
    const minValue = Math.min(0, Math.min(...data.datasets[0].data));
    const valueRange = maxValue - minValue;
    
    const barWidth = chartArea.width / data.labels.length * 0.6;
    const barSpacing = chartArea.width / data.labels.length;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '柱状图'}</text>
    `;
    
    // 绘制坐标轴
    chartSVG += `
        <line x1="${chartArea.x}" y1="${chartArea.y}" x2="${chartArea.x}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
        <line x1="${chartArea.x}" y1="${chartArea.y + chartArea.height}" x2="${chartArea.x + chartArea.width}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
    `;
    
    // 绘制Y轴刻度和标签
    const yAxisSteps = 5;
    for (let i = 0; i <= yAxisSteps; i++) {
        const yValue = minValue + (valueRange / yAxisSteps) * i;
        const yPos = chartArea.y + chartArea.height - (i / yAxisSteps) * chartArea.height;
        
        chartSVG += `
            <line x1="${chartArea.x - 5}" y1="${yPos}" x2="${chartArea.x + 5}" y2="${yPos}" stroke="#dee2e6" stroke-width="1"/>
            <text x="${chartArea.x - 10}" y="${yPos + 4}" class="chart-axis" fill="#6c757d" text-anchor="end">${yValue.toFixed(0)}</text>
        `;
        
        // 绘制网格线
        if (i > 0) {
            chartSVG += `
                <line x1="${chartArea.x}" y1="${yPos}" x2="${chartArea.x + chartArea.width}" y2="${yPos}" stroke="#f0f0f0" stroke-width="1"/>
            `;
        }
    }
    
    // 绘制X轴和Y轴标签
    if (config.xAxis) {
        chartSVG += `
            <text x="${chartArea.x + chartArea.width/2}" y="${chartArea.y + chartArea.height + 40}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle">${config.xAxis}</text>
        `;
    }
    
    if (config.yAxis) {
        chartSVG += `
            <text x="20" y="${chartArea.y + chartArea.height/2}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle" 
                  transform="rotate(-90 20 ${chartArea.y + chartArea.height/2})">${config.yAxis}</text>
        `;
    }
    
    // 绘制柱子
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const barHeight = Math.abs(value - minValue) / valueRange * chartArea.height * 0.9;
        const barX = chartArea.x + i * barSpacing + (barSpacing - barWidth) / 2;
        const barY = chartArea.y + chartArea.height - barHeight;
        
        chartSVG += `
            <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" 
                  fill="#0d6efd" stroke="none" rx="2"/>
            <text x="${barX + barWidth/2}" y="${chartArea.y + chartArea.height + 20}" 
                  class="chart-axis" fill="#6c757d" text-anchor="middle">${label}</text>
        `;
    });
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成条形图SVG
function generateHorizontalBarChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const chartArea = {
        x: 120,
        y: 50,
        width: width - 160,
        height: height - 120
    };
    
    const maxValue = Math.max(...data.datasets[0].data);
    const minValue = Math.min(0, Math.min(...data.datasets[0].data));
    const valueRange = maxValue - minValue;
    
    const barHeight = chartArea.height / data.labels.length * 0.6;
    const barSpacing = chartArea.height / data.labels.length;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '条形图'}</text>
    `;
    
    // 绘制坐标轴
    chartSVG += `
        <line x1="${chartArea.x}" y1="${chartArea.y}" x2="${chartArea.x}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
        <line x1="${chartArea.x}" y1="${chartArea.y + chartArea.height}" x2="${chartArea.x + chartArea.width}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
    `;
    
    // 绘制X轴刻度和标签
    const xAxisSteps = 5;
    for (let i = 0; i <= xAxisSteps; i++) {
        const xValue = minValue + (valueRange / xAxisSteps) * i;
        const xPos = chartArea.x + (i / xAxisSteps) * chartArea.width;
        
        chartSVG += `
            <line x1="${xPos}" y1="${chartArea.y + chartArea.height - 5}" x2="${xPos}" y2="${chartArea.y + chartArea.height + 5}" stroke="#dee2e6" stroke-width="1"/>
            <text x="${xPos}" y="${chartArea.y + chartArea.height + 20}" class="chart-axis" fill="#6c757d" text-anchor="middle">${xValue.toFixed(0)}</text>
        `;
        
        // 绘制网格线
        if (i > 0) {
            chartSVG += `
                <line x1="${xPos}" y1="${chartArea.y}" x2="${xPos}" y2="${chartArea.y + chartArea.height}" stroke="#f0f0f0" stroke-width="1"/>
            `;
        }
    }
    
    // 绘制X轴和Y轴标签
    if (config.yAxis) {
        chartSVG += `
            <text x="${chartArea.x + chartArea.width/2}" y="${chartArea.y + chartArea.height + 50}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle">${config.yAxis}</text>
        `;
    }
    
    if (config.xAxis) {
        chartSVG += `
            <text x="20" y="${chartArea.y + chartArea.height/2}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle" 
                  transform="rotate(-90 20 ${chartArea.y + chartArea.height/2})">${config.xAxis}</text>
        `;
    }
    
    // 绘制条形
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const barWidth = Math.abs(value - minValue) / valueRange * chartArea.width * 0.9;
        const barX = chartArea.x;
        const barY = chartArea.y + i * barSpacing + (barSpacing - barHeight) / 2;
        
        chartSVG += `
            <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" 
                  fill="#198754" stroke="none" rx="2"/>
            <text x="${chartArea.x - 10}" y="${barY + barHeight/2 + 4}" 
                  class="chart-axis" fill="#6c757d" text-anchor="end">${label}</text>
        `;
    });
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成饼图SVG
function generatePieChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const centerX = width / 2;
    const centerY = height / 2 + 10;
    const radius = Math.min(width, height - 120) / 3;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '饼图'}</text>
    `;
    
    const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
    let currentAngle = -Math.PI / 2; // 从顶部开始
    
    const colors = ['#0d6efd', '#198754', '#ffc107', '#dc3545', '#6f42c1', '#fd7e14', '#20c997', '#e83e8c'];
    
    // 绘制饼图扇形
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const sliceAngle = (value / total) * 2 * Math.PI;
        const endAngle = currentAngle + sliceAngle;
        
        const x1 = centerX + radius * Math.cos(currentAngle);
        const y1 = centerY + radius * Math.sin(currentAngle);
        const x2 = centerX + radius * Math.cos(endAngle);
        const y2 = centerY + radius * Math.sin(endAngle);
        
        const largeArcFlag = sliceAngle > Math.PI ? 1 : 0;
        
        chartSVG += `
            <path d="M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z"
                  fill="${colors[i % colors.length]}" stroke="#ffffff" stroke-width="2"/>
        `;
        
        // 添加百分比标签在扇形内
        if (sliceAngle > 0.2) { // 只有当扇形足够大时才显示标签
            const labelAngle = currentAngle + sliceAngle / 2;
            const labelRadius = radius * 0.7;
            const labelX = centerX + labelRadius * Math.cos(labelAngle);
            const labelY = centerY + labelRadius * Math.sin(labelAngle);
            const percentage = ((value / total) * 100).toFixed(1);
            
            chartSVG += `
                <text x="${labelX}" y="${labelY}" class="chart-text" fill="#ffffff" text-anchor="middle" 
                      font-weight="bold" stroke="#000000" stroke-width="0.5">${percentage}%</text>
            `;
        }
        
        currentAngle = endAngle;
    });
    
    // 绘制图例
    const legendStartY = centerY + radius + 30;
    const legendItemHeight = 20;
    const legendItemsPerColumn = Math.ceil(data.labels.length / 2);
    const legendColumnWidth = width / 2;
    
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const percentage = ((value / total) * 100).toFixed(1);
        const columnIndex = Math.floor(i / legendItemsPerColumn);
        const rowIndex = i % legendItemsPerColumn;
        
        const legendX = 20 + columnIndex * legendColumnWidth;
        const legendY = legendStartY + rowIndex * legendItemHeight;
        
        // 图例色块
        chartSVG += `
            <rect x="${legendX}" y="${legendY - 12}" width="12" height="12" 
                  fill="${colors[i % colors.length]}" stroke="none" rx="2"/>
        `;
        
        // 图例文本
        chartSVG += `
            <text x="${legendX + 18}" y="${legendY - 3}" class="chart-axis" fill="#495057">
                ${label}: ${value} (${percentage}%)
            </text>
        `;
    });
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成环形图SVG
function generateDoughnutChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const centerX = width / 2;
    const centerY = height / 2 + 10;
    const outerRadius = Math.min(width, height - 120) / 3;
    const innerRadius = outerRadius * 0.6;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '环形图'}</text>
    `;
    
    const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
    let currentAngle = -Math.PI / 2;
    
    const colors = ['#0d6efd', '#198754', '#ffc107', '#dc3545', '#6f42c1', '#fd7e14', '#20c997', '#e83e8c'];
    
    // 绘制环形图扇形
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const sliceAngle = (value / total) * 2 * Math.PI;
        const endAngle = currentAngle + sliceAngle;
        
        const x1 = centerX + outerRadius * Math.cos(currentAngle);
        const y1 = centerY + outerRadius * Math.sin(currentAngle);
        const x2 = centerX + outerRadius * Math.cos(endAngle);
        const y2 = centerY + outerRadius * Math.sin(endAngle);
        
        const x3 = centerX + innerRadius * Math.cos(endAngle);
        const y3 = centerY + innerRadius * Math.sin(endAngle);
        const x4 = centerX + innerRadius * Math.cos(currentAngle);
        const y4 = centerY + innerRadius * Math.sin(currentAngle);
        
        const largeArcFlag = sliceAngle > Math.PI ? 1 : 0;
        
        chartSVG += `
            <path d="M ${x1} ${y1} A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${x4} ${y4} Z"
                  fill="${colors[i % colors.length]}" stroke="#ffffff" stroke-width="2"/>
        `;
        
        // 添加百分比标签
        if (sliceAngle > 0.2) { // 只有当扇形足够大时才显示标签
            const labelAngle = currentAngle + sliceAngle / 2;
            const labelRadius = (outerRadius + innerRadius) / 2;
            const labelX = centerX + labelRadius * Math.cos(labelAngle);
            const labelY = centerY + labelRadius * Math.sin(labelAngle);
            const percentage = ((value / total) * 100).toFixed(1);
            
            chartSVG += `
                <text x="${labelX}" y="${labelY}" class="chart-text" fill="#ffffff" text-anchor="middle" 
                      font-weight="bold" stroke="#000000" stroke-width="0.5">${percentage}%</text>
            `;
        }
        
        currentAngle = endAngle;
    });
    
    // 在中心添加总计信息
    chartSVG += `
        <text x="${centerX}" y="${centerY - 8}" class="chart-text" fill="#495057" text-anchor="middle" font-weight="bold">总计</text>
        <text x="${centerX}" y="${centerY + 8}" class="chart-text" fill="#495057" text-anchor="middle">${total}</text>
    `;
    
    // 绘制图例
    const legendStartY = centerY + outerRadius + 30;
    const legendItemHeight = 20;
    const legendItemsPerColumn = Math.ceil(data.labels.length / 2);
    const legendColumnWidth = width / 2;
    
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const percentage = ((value / total) * 100).toFixed(1);
        const columnIndex = Math.floor(i / legendItemsPerColumn);
        const rowIndex = i % legendItemsPerColumn;
        
        const legendX = 20 + columnIndex * legendColumnWidth;
        const legendY = legendStartY + rowIndex * legendItemHeight;
        
        // 图例色块
        chartSVG += `
            <rect x="${legendX}" y="${legendY - 12}" width="12" height="12" 
                  fill="${colors[i % colors.length]}" stroke="none" rx="2"/>
        `;
        
        // 图例文本
        chartSVG += `
            <text x="${legendX + 18}" y="${legendY - 3}" class="chart-axis" fill="#495057">
                ${label}: ${value} (${percentage}%)
            </text>
        `;
    });
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成折线图SVG
function generateLineChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const chartArea = {
        x: 80,
        y: 50,
        width: width - 120,
        height: height - 120
    };
    
    const maxValue = Math.max(...data.datasets[0].data);
    const minValue = Math.min(...data.datasets[0].data);
    const valueRange = maxValue - minValue || 1;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '折线图'}</text>
    `;
    
    // 绘制坐标轴
    chartSVG += `
        <line x1="${chartArea.x}" y1="${chartArea.y}" x2="${chartArea.x}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
        <line x1="${chartArea.x}" y1="${chartArea.y + chartArea.height}" x2="${chartArea.x + chartArea.width}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
    `;
    
    // 绘制Y轴刻度和标签
    const yAxisSteps = 5;
    for (let i = 0; i <= yAxisSteps; i++) {
        const yValue = minValue + (valueRange / yAxisSteps) * i;
        const yPos = chartArea.y + chartArea.height - (i / yAxisSteps) * chartArea.height;
        
        chartSVG += `
            <line x1="${chartArea.x - 5}" y1="${yPos}" x2="${chartArea.x + 5}" y2="${yPos}" stroke="#dee2e6" stroke-width="1"/>
            <text x="${chartArea.x - 10}" y="${yPos + 4}" class="chart-axis" fill="#6c757d" text-anchor="end">${yValue.toFixed(1)}</text>
        `;
        
        // 绘制网格线
        if (i > 0) {
            chartSVG += `
                <line x1="${chartArea.x}" y1="${yPos}" x2="${chartArea.x + chartArea.width}" y2="${yPos}" stroke="#f0f0f0" stroke-width="1"/>
            `;
        }
    }
    
    // 绘制X轴和Y轴标签
    if (config.xAxis) {
        chartSVG += `
            <text x="${chartArea.x + chartArea.width/2}" y="${chartArea.y + chartArea.height + 40}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle">${config.xAxis}</text>
        `;
    }
    
    if (config.yAxis) {
        chartSVG += `
            <text x="20" y="${chartArea.y + chartArea.height/2}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle" 
                  transform="rotate(-90 20 ${chartArea.y + chartArea.height/2})">${config.yAxis}</text>
        `;
    }
    
    // 构建路径和绘制数据点
    let pathData = '';
    const pointSpacing = chartArea.width / (data.labels.length - 1);
    
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const pointX = chartArea.x + i * pointSpacing;
        const pointY = chartArea.y + chartArea.height - ((value - minValue) / valueRange) * chartArea.height * 0.9;
        
        if (i === 0) {
            pathData += `M ${pointX} ${pointY}`;
        } else {
            pathData += ` L ${pointX} ${pointY}`;
        }
        
        // 绘制数据点
        chartSVG += `<circle cx="${pointX}" cy="${pointY}" r="4" fill="#0d6efd" stroke="#ffffff" stroke-width="2"/>`;
        
        // X轴标签
        chartSVG += `<text x="${pointX}" y="${chartArea.y + chartArea.height + 20}" class="chart-axis" fill="#6c757d" text-anchor="middle">${label}</text>`;
    });
    
    // 绘制折线
    chartSVG += `<path d="${pathData}" stroke="#0d6efd" stroke-width="2" fill="none"/>`;
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成面积图SVG
function generateAreaChartSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    const chartArea = {
        x: 80,
        y: 50,
        width: width - 120,
        height: height - 120
    };
    
    const maxValue = Math.max(...data.datasets[0].data);
    const minValue = Math.min(...data.datasets[0].data);
    const valueRange = maxValue - minValue || 1;
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '面积图'}</text>
    `;
    
    // 绘制坐标轴
    chartSVG += `
        <line x1="${chartArea.x}" y1="${chartArea.y}" x2="${chartArea.x}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
        <line x1="${chartArea.x}" y1="${chartArea.y + chartArea.height}" x2="${chartArea.x + chartArea.width}" y2="${chartArea.y + chartArea.height}" stroke="#dee2e6" stroke-width="2"/>
    `;
    
    // 绘制Y轴刻度和标签
    const yAxisSteps = 5;
    for (let i = 0; i <= yAxisSteps; i++) {
        const yValue = minValue + (valueRange / yAxisSteps) * i;
        const yPos = chartArea.y + chartArea.height - (i / yAxisSteps) * chartArea.height;
        
        chartSVG += `
            <line x1="${chartArea.x - 5}" y1="${yPos}" x2="${chartArea.x + 5}" y2="${yPos}" stroke="#dee2e6" stroke-width="1"/>
            <text x="${chartArea.x - 10}" y="${yPos + 4}" class="chart-axis" fill="#6c757d" text-anchor="end">${yValue.toFixed(1)}</text>
        `;
        
        // 绘制网格线
        if (i > 0) {
            chartSVG += `
                <line x1="${chartArea.x}" y1="${yPos}" x2="${chartArea.x + chartArea.width}" y2="${yPos}" stroke="#f0f0f0" stroke-width="1"/>
            `;
        }
    }
    
    // 绘制X轴和Y轴标签
    if (config.xAxis) {
        chartSVG += `
            <text x="${chartArea.x + chartArea.width/2}" y="${chartArea.y + chartArea.height + 40}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle">${config.xAxis}</text>
        `;
    }
    
    if (config.yAxis) {
        chartSVG += `
            <text x="20" y="${chartArea.y + chartArea.height/2}" 
                  class="chart-axis-label" fill="#495057" text-anchor="middle" 
                  transform="rotate(-90 20 ${chartArea.y + chartArea.height/2})">${config.yAxis}</text>
        `;
    }
    
    // 构建面积路径
    let pathData = '';
    let areaPath = '';
    const pointSpacing = chartArea.width / (data.labels.length - 1);
    
    // 面积路径从底部开始
    areaPath += `M ${chartArea.x} ${chartArea.y + chartArea.height}`;
    
    data.labels.forEach((label, i) => {
        const value = data.datasets[0].data[i];
        const pointX = chartArea.x + i * pointSpacing;
        const pointY = chartArea.y + chartArea.height - ((value - minValue) / valueRange) * chartArea.height * 0.9;
        
        // 线条路径
        if (i === 0) {
            pathData += `M ${pointX} ${pointY}`;
        } else {
            pathData += ` L ${pointX} ${pointY}`;
        }
        
        // 面积路径
        if (i === 0) {
            areaPath += ` L ${pointX} ${pointY}`;
        } else {
            areaPath += ` L ${pointX} ${pointY}`;
        }
        
        // 绘制数据点
        chartSVG += `<circle cx="${pointX}" cy="${pointY}" r="3" fill="#0d6efd" stroke="#ffffff" stroke-width="2"/>`;
        
        // X轴标签
        chartSVG += `<text x="${pointX}" y="${chartArea.y + chartArea.height + 20}" class="chart-axis" fill="#6c757d" text-anchor="middle">${label}</text>`;
    });
    
    // 完成面积路径
    areaPath += ` L ${chartArea.x + chartArea.width} ${chartArea.y + chartArea.height} Z`;
    
    // 绘制面积
    chartSVG += `<path d="${areaPath}" fill="rgba(13, 110, 253, 0.3)" stroke="none"/>`;
    
    // 绘制折线
    chartSVG += `<path d="${pathData}" stroke="#0d6efd" stroke-width="2" fill="none"/>`;
    
    chartSVG += '</g>';
    return chartSVG;
}

// 生成表格SVG
function generateTableSVG(chart, config) {
    const { x, y, width, height, title } = chart;
    const data = prepareChartDataForExport(config);
    
    if (!data || !data.labels || data.labels.length === 0) {
        return generatePlaceholderSVG(chart);
    }
    
    let chartSVG = `
    <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" stroke="#dee2e6" stroke-width="1" rx="4"/>
        <text x="${width/2}" y="30" class="chart-title" fill="#212529">${title || config.title || '数据表格'}</text>
    `;
    
    const tableStartY = 50;
    const rowHeight = 25;
    const headerHeight = 30;
    const availableHeight = height - tableStartY - 20;
    const maxRows = Math.floor((availableHeight - headerHeight) / rowHeight);
    const numCols = Math.max(2, data.labels.length + 1); // 至少2列：标签列+数据列
    const colWidth = (width - 40) / numCols;
    
    const displayData = data.datasets && data.datasets[0] ? data.datasets[0].data.slice(0, maxRows) : [];
    const displayLabels = data.labels.slice(0, maxRows);
    
    const tableHeight = headerHeight + displayData.length * rowHeight;
    
    // 绘制表格主边框
    chartSVG += `
        <rect x="20" y="${tableStartY}" width="${width - 40}" height="${tableHeight}" 
              fill="none" stroke="#495057" stroke-width="2"/>
    `;
    
    // 绘制表头背景
    chartSVG += `
        <rect x="20" y="${tableStartY}" width="${width - 40}" height="${headerHeight}" 
              fill="#e9ecef" stroke="none"/>
    `;
    
    // 绘制垂直分隔线
    for (let i = 1; i < numCols; i++) {
        const lineX = 20 + i * colWidth;
        chartSVG += `
            <line x1="${lineX}" y1="${tableStartY}" x2="${lineX}" y2="${tableStartY + tableHeight}" 
                  stroke="#495057" stroke-width="1"/>
        `;
    }
    
    // 绘制水平分隔线
    chartSVG += `
        <line x1="20" y1="${tableStartY + headerHeight}" x2="${width - 20}" y2="${tableStartY + headerHeight}" 
              stroke="#495057" stroke-width="1"/>
    `;
    
    for (let i = 1; i <= displayData.length; i++) {
        const lineY = tableStartY + headerHeight + i * rowHeight;
        chartSVG += `
            <line x1="20" y1="${lineY}" x2="${width - 20}" y2="${lineY}" 
                  stroke="#dee2e6" stroke-width="0.5"/>
        `;
    }
    
    // 绘制表头文字
    chartSVG += `
        <text x="${20 + colWidth/2}" y="${tableStartY + headerHeight/2 + 5}" class="chart-text" 
              fill="#212529" text-anchor="middle" font-weight="bold">类别</text>
    `;
    
    chartSVG += `
        <text x="${20 + colWidth + colWidth/2}" y="${tableStartY + headerHeight/2 + 5}" class="chart-text" 
              fill="#212529" text-anchor="middle" font-weight="bold">数值</text>
    `;
    
    // 如果有额外列，添加更多表头
    if (numCols > 2) {
        for (let i = 2; i < numCols; i++) {
            chartSVG += `
                <text x="${20 + i * colWidth + colWidth/2}" y="${tableStartY + headerHeight/2 + 5}" class="chart-text" 
                      fill="#212529" text-anchor="middle" font-weight="bold">列${i}</text>
            `;
        }
    }
    
    // 绘制数据行
    displayData.forEach((value, rowIndex) => {
        const rowY = tableStartY + headerHeight + (rowIndex + 0.5) * rowHeight + 5;
        
        // 交替行背景
        if (rowIndex % 2 === 1) {
            chartSVG += `
                <rect x="20" y="${tableStartY + headerHeight + rowIndex * rowHeight}" 
                      width="${width - 40}" height="${rowHeight}" 
                      fill="#f8f9fa" stroke="none"/>
            `;
        }
        
        // 类别标签
        const label = displayLabels[rowIndex] || `项目 ${rowIndex + 1}`;
        chartSVG += `
            <text x="${20 + colWidth/2}" y="${rowY}" class="chart-text" fill="#495057" 
                  text-anchor="middle">${label}</text>
        `;
        
        // 数值
        chartSVG += `
            <text x="${20 + colWidth + colWidth/2}" y="${rowY}" class="chart-text" fill="#212529" 
                  text-anchor="middle" font-weight="500">${value}</text>
        `;
        
        // 额外列数据 (如果有)
        if (numCols > 2) {
            for (let i = 2; i < numCols; i++) {
                chartSVG += `
                    <text x="${20 + i * colWidth + colWidth/2}" y="${rowY}" class="chart-text" fill="#6c757d" 
                          text-anchor="middle">-</text>
                `;
            }
        }
    });
    
    // 如果数据被截断，显示提示
    if (data.labels.length > maxRows) {
        chartSVG += `
            <text x="${width/2}" y="${tableStartY + tableHeight + 15}" class="chart-text" 
                  fill="#6c757d" text-anchor="middle" font-style="italic">
                显示前${maxRows}条，共${data.labels.length}条数据
            </text>
        `;
    }
    
    chartSVG += '</g>';
    return chartSVG;
}

function downloadAsRealChartPDF() {
    showErrorMessage('PDF下载功能正在开发中');
}

// 导出全局函数
window.initializeStep4 = initializeStep4;
window.updateFinalPreview = updateFinalPreview;
window.downloadOutput = downloadOutput;
window.saveTemplateFromStep4 = saveTemplateFromStep4;
window.zoomPreview = zoomPreview;
window.showModal = showModal;