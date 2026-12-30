'use strict'

function normalizePublicPath (publicPath) {
  if (!publicPath || publicPath === 'auto') {
    return ''
  }
  return publicPath.endsWith('/') ? publicPath : `${publicPath}/`
}

function escapeAttr (value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function serializeJsString (value) {
  return JSON.stringify(String(value))
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function collectEntrypointAssets (compilation) {
  const css = []
  const js = []
  const seenCss = new Set()
  const seenJs = new Set()

  for (const entrypoint of compilation.entrypoints.values()) {
    for (const file of entrypoint.getFiles()) {
      const cleanFile = file.split(/[?#]/)[0]
      if (cleanFile.endsWith('.map') || cleanFile.includes('.hot-update.')) {
        continue
      }
      if (cleanFile.endsWith('.css') && !seenCss.has(file)) {
        seenCss.add(file)
        css.push(file)
      } else if ((cleanFile.endsWith('.js') || cleanFile.endsWith('.mjs')) && !seenJs.has(file)) {
        seenJs.add(file)
        js.push(file)
      }
    }
  }

  return { css, js }
}

function renderHtml ({
  title = 'yotaka',
  css = [],
  js = [],
  publicPath = '',
  isBrowser = false,
  isDevelopment = false,
  nodeModules = false
} = {}) {
  const prefix = normalizePublicPath(publicPath)
  const headParts = [
    '<meta charset="utf-8">',
    `<title>${escapeAttr(title)}</title>`
  ]

  if (nodeModules) {
    headParts.push(
      `<script>require('module').globalPaths.push(${serializeJsString(nodeModules)})</script>`
    )
  }

  for (const file of css) {
    headParts.push(`<link href="${escapeAttr(prefix + file)}" rel="stylesheet">`)
  }

  const bodyParts = ['<div id="app"></div>']

  if (!isBrowser && !isDevelopment) {
    bodyParts.push(
      "<script>window.__static = require('path').join(__dirname, '/static').replace(/\\\\/g, '\\\\\\\\')</script>"
    )
  }

  for (const file of js) {
    bodyParts.push(`<script src="${escapeAttr(prefix + file)}"></script>`)
  }

  return `<!DOCTYPE html><html lang="ja"><head>${headParts.join('')}</head><body>${bodyParts.join('')}</body></html>`
}

class SimpleHtmlPlugin {
  constructor (options = {}) {
    this.options = {
      filename: 'index.html',
      title: 'yotaka',
      isBrowser: false,
      isDevelopment: false,
      nodeModules: false,
      ...options
    }
  }

  apply (compiler) {
    const { Compilation, sources: { RawSource } } = compiler.webpack

    compiler.hooks.thisCompilation.tap('SimpleHtmlPlugin', compilation => {
      compilation.hooks.processAssets.tap(
        {
          name: 'SimpleHtmlPlugin',
          stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE
        },
        () => {
          const { css, js } = collectEntrypointAssets(compilation)
          const html = renderHtml({
            title: this.options.title,
            css,
            js,
            publicPath: compilation.outputOptions.publicPath,
            isBrowser: Boolean(this.options.isBrowser),
            isDevelopment: Boolean(this.options.isDevelopment),
            nodeModules: this.options.nodeModules || false
          })
          compilation.emitAsset(this.options.filename, new RawSource(html))
        }
      )
    })
  }
}

SimpleHtmlPlugin.renderHtml = renderHtml
SimpleHtmlPlugin.collectEntrypointAssets = collectEntrypointAssets
SimpleHtmlPlugin.normalizePublicPath = normalizePublicPath

module.exports = SimpleHtmlPlugin
