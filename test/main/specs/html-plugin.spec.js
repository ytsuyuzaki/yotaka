import { expect } from 'chai'
import SimpleHtmlPlugin from '../../../.electron-vue/html-plugin'

describe('SimpleHtmlPlugin', () => {
  describe('normalizePublicPath', () => {
    it('normalizes empty and auto public paths to an empty string', () => {
      expect(SimpleHtmlPlugin.normalizePublicPath('')).to.equal('')
      expect(SimpleHtmlPlugin.normalizePublicPath(undefined)).to.equal('')
      expect(SimpleHtmlPlugin.normalizePublicPath('auto')).to.equal('')
    })

    it('ensures non-empty public paths end with a slash', () => {
      expect(SimpleHtmlPlugin.normalizePublicPath('/assets')).to.equal('/assets/')
      expect(SimpleHtmlPlugin.normalizePublicPath('/assets/')).to.equal('/assets/')
    })
  })

  describe('renderHtml', () => {
    it('renders production Electron HTML with __static and injected assets', () => {
      const html = SimpleHtmlPlugin.renderHtml({
        css: ['styles.css'],
        js: ['renderer.js'],
        isBrowser: false,
        isDevelopment: false,
        nodeModules: false
      })

      expect(html).to.include('<meta charset="utf-8">')
      expect(html).to.include('<title>yotaka</title>')
      expect(html).to.include('<div id="app"></div>')
      expect(html).to.include('<link href="styles.css" rel="stylesheet">')
      expect(html).to.include('<script src="renderer.js"></script>')
      expect(html).to.include(
        "window.__static = require('path').join(__dirname, '/static').replace(/\\\\/g, '\\\\\\\\')"
      )
      expect(html).to.not.include('globalPaths')
      expect(html.indexOf('<link href="styles.css" rel="stylesheet">')).to.be.lessThan(html.indexOf('</head>'))
      expect(html.indexOf('<script src="renderer.js"></script>')).to.be.greaterThan(html.indexOf('<body>'))
    })

    it('renders development Electron HTML with safely escaped globalPaths and without __static', () => {
      const html = SimpleHtmlPlugin.renderHtml({
        js: ['renderer.js'],
        isBrowser: false,
        isDevelopment: true,
        nodeModules: 'C:\\app\\node_modules</script>'
      })

      expect(html).to.include(
        `require('module').globalPaths.push("C:\\\\app\\\\node_modules\\u003c/script>")`
      )
      expect(html).to.not.include('window.__static')
      expect(html).to.not.include('</script>")')
    })

    it('renders web production HTML without globalPaths or __static', () => {
      const html = SimpleHtmlPlugin.renderHtml({
        css: ['styles.css'],
        js: ['web.js'],
        publicPath: '/assets',
        isBrowser: true,
        isDevelopment: false,
        nodeModules: false
      })

      expect(html).to.include('<link href="/assets/styles.css" rel="stylesheet">')
      expect(html).to.include('<script src="/assets/web.js"></script>')
      expect(html).to.not.include('globalPaths')
      expect(html).to.not.include('window.__static')
    })
  })

  describe('apply', () => {
    it('emits index.html from entrypoint assets while ignoring maps and hot updates', () => {
      const emitted = {}
      let processAssetsTap = null
      let compilationTap = null

      class MockRawSource {
        constructor (source) {
          this.source = source
        }
      }

      const compiler = {
        webpack: {
          Compilation: { PROCESS_ASSETS_STAGE_SUMMARIZE: 1000 },
          sources: { RawSource: MockRawSource }
        },
        hooks: {
          thisCompilation: {
            tap: (name, fn) => {
              compilationTap = fn
            }
          }
        }
      }

      const compilation = {
        outputOptions: { publicPath: 'auto' },
        entrypoints: new Map([
          ['renderer', {
            getFiles: () => [
              'styles.css',
              'styles.css.map',
              'renderer.js',
              'renderer.js.map',
              'renderer.123.hot-update.js',
              'styles.css'
            ]
          }]
        ]),
        hooks: {
          processAssets: {
            tap: (opts, fn) => {
              processAssetsTap = fn
            }
          }
        },
        emitAsset: (filename, source) => {
          emitted[filename] = source.source
        }
      }

      const plugin = new SimpleHtmlPlugin({
        filename: 'index.html',
        isBrowser: false,
        isDevelopment: false,
        nodeModules: false
      })

      plugin.apply(compiler)
      compilationTap(compilation)
      processAssetsTap()

      expect(emitted['index.html']).to.be.a('string')
      expect(emitted['index.html'].match(/styles\.css/g)).to.have.lengthOf(1)
      expect(emitted['index.html']).to.include('<script src="renderer.js"></script>')
      expect(emitted['index.html']).to.not.include('.map')
      expect(emitted['index.html']).to.not.include('.hot-update.')
    })
  })
})
