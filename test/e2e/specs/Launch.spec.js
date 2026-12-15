import utils from '../utils'

describe('Launch', function () {
  beforeEach(utils.beforeEach)
  afterEach(utils.afterEach)

  it('shows the proper application title', async function () {
    this.timeout(10000)
    const title = await this.app.evaluate(({ app }) => app.getName())
    expect(title).to.equal('yotaka')
  })

  it('serves a podcast RSS feed after launch', async function () {
    this.timeout(10000)
    const port = await this.app.evaluate(async ({ app }) => {
      await app.whenReady()
      return global.__port
    })
    const response = await fetch(`http://127.0.0.1:${port}/rss.xml`, {
      signal: AbortSignal.timeout(5000)
    })
    expect(response.status).to.equal(200)
    const xml = await response.text()
    expect(xml).to.include('<rss ').and.to.include('<channel>')
    expect(xml).to.include('/media/episode.mp3')
    expect(xml).not.to.include('.hidden.mp3')
  })
})
