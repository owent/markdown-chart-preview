import Chart from 'chart.js/auto';

const styles = new CSSStyleSheet();
styles.replaceSync(':host { contain: layout; } canvas { display: block; }');

export function draw(node, config, { theme }) {
  const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [styles];
  const surface = document.createElement('div');
  surface.style.height = '100%';
  surface.style.width = '100%';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  const title = config.options?.plugins?.title?.text;
  const label = node.getAttribute('aria-label');
  if (label === '') canvas.setAttribute('aria-hidden', 'true');
  else canvas.setAttribute('aria-label', label ?? (typeof title === 'string' && title ? title : `${config.type} chart`));
  surface.append(canvas);
  root.replaceChildren(surface);

  Chart.defaults.set('scale', { border: { color: theme.line }, grid: { color: theme.grid }, ticks: { color: theme.muted } });
  const chartOptions = {
    color: theme.foreground, ...config.options,
    font: { family: theme.font, ...config.options?.font },
    responsive: false, maintainAspectRatio: false, devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) chartOptions.animation = false;
  let chart;
  const fit = () => {
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!width || !height) return;
    chart.options.devicePixelRatio = Math.min(chartOptions.devicePixelRatio, Math.sqrt(4_000_000 / (width * height)), 4096 / width, 4096 / height);
    chart.resize(width, height);
  };
  const resize = new ResizeObserver(fit);
  try {
    chart = new Chart(canvas, { ...config, options: chartOptions });
    fit();
    resize.observe(surface);
    return () => {
      resize.disconnect();
      chart.destroy();
    };
  } catch (error) {
    resize.disconnect();
    Chart.getChart(canvas)?.destroy();
    throw error;
  }
}
