export function isTemplateImage(path: string) {
  return /^\/images\/ai-campus-\d+\.svg$/.test(path);
}

export function articleImage(path: string) {
  return !path || isTemplateImage(path) ? "/images/layers.webp" : path;
}
