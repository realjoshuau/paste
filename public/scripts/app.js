window.Prism = window.Prism || {};
window.Prism.plugins = window.Prism.plugins || {};

document.addEventListener("DOMContentLoaded", () => {
  if (window.Prism?.plugins?.autoloader) {
    window.Prism.plugins.autoloader.languages_path = "/vendor/prismjs/components/";
  }

  if (window.Prism?.highlightAll) {
    window.Prism.highlightAll();
  }
});
